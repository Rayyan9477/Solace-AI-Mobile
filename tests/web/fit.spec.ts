/** Small phones, phones held sideways, slow connections, and people who listen. */
import type { Page } from "@playwright/test";

import { expect, test } from "./app";

const PAGES = [
  "/home", "/mood", "/mood/log", "/mood/calendar", "/journal", "/journal/new", "/chat", "/profile",
  "/profile/account", "/profile/lock", "/profile/goals", "/sleep", "/sleep/log", "/mindful",
  "/mindful/soundscapes", "/mindful/breathing", "/search", "/notifications/reminders", "/crisis",
  "/crisis/contact", "/check",
];

/** What can be read or pressed and is partly outside the window or its parent. */
const cutOff = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("body *")].flatMap((element) => {
      if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return [];
      if (element.closest("[aria-hidden=true], svg, #start, [aria-live]")) return [];
      const hasText = [...element.childNodes].some(
        ({ nodeType, textContent }) => nodeType === Node.TEXT_NODE && textContent?.trim(),
      );
      if (!hasText && !element.matches("[role=button], [role=radio], input, textarea")) return [];
      let [left, right] = [0, innerWidth];
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        const { overflowX } = getComputedStyle(parent);
        if (/auto|scroll/.test(overflowX) && parent.scrollWidth > parent.clientWidth + 1) return [];
        if (overflowX !== "hidden") continue;
        const box = parent.getBoundingClientRect();
        left = Math.max(left, box.left);
        right = Math.min(right, box.right);
      }
      const box = element.getBoundingClientRect();
      const isCut = box.width > 0 && (box.left < left - 2 || box.right > right + 2);
      return isCut ? [element.dataset.testid ?? element.textContent ?? "?"] : [];
    }),
  );

for (const [name, size] of Object.entries({
  "a small phone": { height: 568, width: 320 },
  "a phone held sideways": { height: 390, width: 844 },
})) {
  test(`nothing is cut off on ${name}`, async ({ app, page }) => {
    test.skip(test.info().project.name !== "phone", "Sets its own size");
    test.setTimeout(90_000);
    await page.setViewportSize(size);
    await app.openSignedIn("/home");
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator("[data-testid$=-skeleton]:visible")).toHaveCount(0);
      // Faces and charts first have to learn how much room there is.
      await expect.poll(() => cutOff(page), { message: path, timeout: 5_000 }).toEqual([]);
    }
  });
}

test("every text is in one of the two typefaces of the app", async ({ app, page }) => {
  test.skip(test.info().project.name !== "phone", "The same everywhere");
  test.setTimeout(90_000);
  /** What is shown in some typeface of the browser's own. */
  const others = (): Promise<string[]> =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("body *")].flatMap((element) => {
        if (!element.checkVisibility() || element.closest("#start, [aria-live], [data-testid=spoken-phase]")) return [];
        const words = [...element.childNodes]
          .map(({ nodeType, textContent }) => (nodeType === Node.TEXT_NODE ? textContent?.trim() : ""))
          .join("");
        if (!words && !element.matches("input, textarea")) return [];
        const { fontFamily } = getComputedStyle(element);
        return /^"?(Inter|Fraunces|Ionicons)/i.test(fontFamily)
          ? []
          : [`${words || element.getAttribute("aria-label")}: ${fontFamily.slice(0, 20)}`];
      }),
    );
  await app.openSignedIn("/home");
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.locator("[data-testid$=-skeleton]:visible")).toHaveCount(0);
    await expect.poll(others, { message: path, timeout: 5_000 }).toEqual([]);
  }
  await page.goto("/sleep/log");
  await page.getByText("Went to bed").click();
  await expect(page.getByText("When did you go to bed?")).toBeVisible();
  await expect.poll(others).toEqual([]);
});

test("the chosen colors are on the page, its buttons and its dialogs", async ({ app, page }) => {
  test.skip(test.info().project.name !== "phone", "The same everywhere");
  await app.openSignedIn("/profile/appearance");
  const button = app.$("continue-button");
  const color = () => button.evaluate((element) => getComputedStyle(element).backgroundColor);
  const background = (): Promise<string[]> =>
    page.evaluate(() => [...new Set(document.elementsFromPoint(195, 30).map((element) => getComputedStyle(element).backgroundColor))].filter((value) => value !== "rgba(0, 0, 0, 0)"));
  const [before, behind] = [await color(), await background()];
  await app.$("theme-card-softRose").click();
  await expect.poll(color).not.toBe(before);
  expect(await background()).not.toEqual(behind);
  // Also what the browser draws itself, around the page.
  const around = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toContain(around);
});

test("on a phone held sideways, 988 and the way into every part show at once", async ({
  app,
  page,
}) => {
  test.skip(test.info().project.name !== "phone", "Sets its own size");
  await page.setViewportSize({ height: 390, width: 844 });
  await app.openSignedIn("/crisis");
  await expect(app.$("call-988-button")).toBeInViewport({ ratio: 1 });
  await page.goto("/home");
  for (const part of ["home", "profile", "search", "support"]) {
    await expect(app.$(`rail-${part}`)).toBeInViewport({ ratio: 0.95 });
  }
});

test("no page slides sideways", async ({ app, page }) => {
  test.skip(test.info().project.name !== "phone", "Sets its own size");
  await page.setViewportSize({ height: 700, width: 320 });
  await app.openSignedIn("/home");
  const spare = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  for (const [path, shown] of [
    ["/sleep", "log-sleep-button"],
    ["/sleep/log", "save-button"],
    ["/mindful", "featured-card"],
    ["/mindful/soundscapes", "sound-rain"],
  ] as const) {
    await page.goto(path);
    await expect(app.$(shown)).toBeVisible();
    await expect.poll(spare, { message: path }).toBeLessThanOrEqual(0);
  }
});

test("the kinds of practice at home are not broken mid-word", async ({ app, page }) => {
  await app.openSignedIn("/home");
  await expect(app.$("article-card-body-scan")).toBeVisible();
  // One line of them is under 24 pixels high.
  for (const kind of ["Breathing", "Meditation"]) {
    const label = page.getByText(kind, { exact: true }).last();
    expect((await label.boundingBox())!.height, kind).toBeLessThan(24);
  }
});

test("a very long word stays inside", async ({ app, page }) => {
  await app.openSignedIn("/chat");
  await app.$("new-conversation-fab").click();
  await app.$("message-input-field").fill(`https://example.com/${"a".repeat(200)}`);
  await app.$("message-input-send-button").click();
  await expect(page.locator("[data-testid^=ai-bubble]").first()).toBeVisible();
  expect(await cutOff(page)).toEqual([]);
});

test("the numbers for a crisis are there before the app is", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  let arrive = (): void => undefined;
  const slow = new Promise<void>((resolve) => {
    arrive = resolve;
  });
  await page.route("**/*.js", async (route) => {
    await slow;
    await route.continue();
  });
  await page.goto("/auth/welcome", { waitUntil: "commit" });
  await expect(page.getByRole("link", { name: "call 988" })).toBeVisible();
  arrive();
  await expect(page.getByText("Solace is opening…")).toHaveCount(0);
  await context.close();
});

test("a screen reader hears that something was saved, and an answer", async ({ app, page }) => {
  await app.openSignedIn("/journal/new");
  await app.$("body-input").fill("Rain on the window.");
  await app.$("save-button").click();
  const announcements = page.getByTestId("announcements");
  await expect(announcements).toHaveText("Saved");
  await page.goto("/home");
  await app.$("mood-selector").getByRole("radio").first().click();
  await expect(announcements).toHaveText("Saved");
  await page.goto("/chat");
  await app.$("new-conversation-fab").click();
  await app.$("message-input-field").fill("I had a long day");
  await app.$("message-input-send-button").click();
  await expect(announcements).toHaveText(/^Solace: ./);
});

test("the keyboard starts at the heading of a new page, and arrows go from face to face", async ({
  app,
  page,
}) => {
  await app.openSignedIn("/mood");
  await app.$("log-mood-fab").press("Enter");
  await expect(page.locator("h1:focus")).toHaveText(/How are you/);
  await page.getByRole("radio", { name: "Struggling" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Down" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("radio", { name: "Down" })).toBeChecked();
});

test("an iPhone has no reason to zoom in on a field", async ({ app, page }) => {
  await app.openSignedIn("/chat");
  await app.$("new-conversation-fab").click();
  await expect(app.$("message-input-field")).toBeVisible();
  const small = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("input, textarea")]
        .filter((field) => parseFloat(getComputedStyle(field).fontSize) < 16)
        .map((field) => field.getAttribute("data-testid")),
    );
  expect(await small()).toEqual([]);
  for (const path of ["/journal/new", "/search", "/crisis/contact", "/mood/log"]) {
    await page.goto(path);
    await expect(page.locator("input:visible, textarea:visible").first()).toBeVisible();
    expect(await small(), path).toEqual([]);
  }
});
