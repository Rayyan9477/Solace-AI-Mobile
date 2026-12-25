/** WCAG 2.1 AA as far as a machine can tell, and use without a mouse. */
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect, test } from "./app";

const ONBOARDED = { hasCompletedOnboarding: true, hasConsented: true, isAuthenticated: true };
const PAGES: Record<string, { state: object | null; paths: string[] }> = {
  "signed out": {
    paths: [
      "/auth/welcome", "/auth/signin", "/auth/signup", "/auth/forgot-password",
      "/verify-email?token=a", "/reset-password?token=a", "/crisis", "/nope",
    ],
    state: null,
  },
  agreeing: { paths: ["/agree"], state: { ...ONBOARDED, hasConsented: false } },
  "setting up": {
    paths: ["name", "assessment", "assessment/q/1", "goals", "theme", "emergency-contact", "tour"].map(
      (step) => `/onboarding/${step}`,
    ),
    state: { ...ONBOARDED, hasCompletedOnboarding: false },
  },
  "mood and chat": {
    paths: [
      "/home", "/mood", "/mood/log", "/mood/calendar", "/mood/insights", "/chat",
      "/chat/thoughts", "/chat/cbt", "/journal", "/journal/new", "/search",
    ],
    state: ONBOARDED,
  },
  "sleep and practice": {
    paths: [
      "/sleep", "/sleep/log", "/sleep/insights", "/mindful", "/mindful/breathing",
      "/mindful/soundscapes", "/mindful/play/body-scan", "/crisis", "/crisis/contact",
    ],
    state: ONBOARDED,
  },
  settings: {
    paths: [
      "/profile", "/profile/account", "/profile/appearance", "/profile/goals", "/profile/lock",
      "/profile/agreements", "/profile/password", "/notifications", "/notifications/reminders",
    ],
    state: ONBOARDED,
  },
};

test.describe("no findings", () => {
  test.use({ bypassCSP: true, contextOptions: { reducedMotion: "reduce" } });
  for (const [name, { paths, state }] of Object.entries(PAGES)) {
    test(name, async ({ app, page }) => {
      test.slow();
      if (state) await app.openSignedIn(paths[0]!, state);
      for (const path of paths) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await expect(page.locator("main")).toBeVisible();
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(
          violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html.slice(0, 200)}`),
          path,
        ).toEqual([]);
        await expect(page).toHaveTitle(/Solace/);
      }
    });
  }
});

test("a check-in with the keyboard alone", async ({ app, page }) => {
  await app.openSignedIn("/mood/log");
  await expect(page.getByRole("radio", { name: "Content" })).toBeVisible();
  const reach = async (name: RegExp): Promise<void> => {
    for (let presses = 0; presses < 60; presses += 1) {
      await page.keyboard.press("Tab");
      const label = await page.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        return active?.getAttribute("aria-label") ?? active?.innerText ?? "";
      });
      if (!name.test(label)) continue;
      // Whoever cannot use a mouse has to see where they are.
      await expect(page.locator(":focus-visible")).toHaveCSS("outline-style", "solid");
      return;
    }
    throw new Error(`Tab never reached ${name}`);
  };
  await reach(/^Content/);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("radio", { name: "Content" })).toBeChecked();
  await reach(/log this mood/i);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/mood$/);
});

test("Escape closes a dialog and focus stays inside while it is open", async ({ app, page }, info) => {
  test.skip(info.project.name !== "desktop", "Phones have full pages instead");
  await app.openSignedIn("/home");
  await page.getByLabel("Sleep").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let presses = 0; presses < 25; presses += 1) {
    await page.keyboard.press("Tab");
    const isOutside = await page.evaluate(() => {
      const active = document.activeElement;
      return Boolean(active && active !== document.body && !active.closest('[role="dialog"]'));
    });
    expect(isOutside, `after ${presses + 1} presses`).toBe(false);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("text can be twice as large", async ({ app, page }, info) => {
  test.skip(info.project.name !== "desktop", "Zooming a desktop page to 200% halves its width");
  // 200% on a 1280 px screen leaves 640.
  await page.setViewportSize({ height: 512, width: 640 });
  await app.openSignedIn("/home");
  for (const path of ["/home", "/mood", "/journal/new", "/profile/account", "/crisis", "/sleep/log"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const cut = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(cut, path).toBe(false);
  }
});

/** As someone who has yet to go through onboarding. */
const signAsNew = (page: Page) =>
  page.evaluate(
    (value) => localStorage.setItem("@solace/auth_state", value),
    JSON.stringify({ ...ONBOARDED, hasCompletedOnboarding: false }),
  );

test("a dialog has a name, and the keyboard lands on something that has one", async ({ app, page }) => {
  await app.openSignedIn("/profile/account");
  const opener = page.getByRole("button", { name: "Delete my data" });
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Delete everything on this device?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep my data" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();

  // One without buttons of its own has a way out that can be found.
  await page.goto("/mindful/breathing");
  await page.getByRole("button", { name: "Pattern" }).click();
  const patterns = page.getByRole("dialog", { name: "Pattern" });
  await patterns.getByRole("button", { name: "Close" }).press("Enter");
  await expect(patterns).toBeHidden();
});

test("the headings, the names and the titles say what is there", async ({ app, page }) => {
  await app.openSignedIn("/chat");
  await page.getByRole("button", { name: "New chat" }).click();
  // The bar with all its buttons was one heading.
  await expect(page.getByRole("heading", { exact: true, level: 1, name: "Solace" })).toBeVisible();

  await page.goto("/mood/insights");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

  await page.goto("/mindful/breathing");
  const pause = page.getByRole("button", { name: "Pause breathing exercise" });
  await expect(pause).not.toHaveAttribute("aria-pressed");

  await signAsNew(page);
  await page.goto("/onboarding/goals");
  await expect(page).toHaveTitle("Goals · Solace");
});

test("the search field shows that typing goes there", async ({ app, page }) => {
  await app.openSignedIn("/search");
  const field = app.$("search-input");
  const color = () => app.$("search-input-wrap").evaluate((el) => getComputedStyle(el).borderColor);
  await expect(field).toBeFocused();
  const focused = await color();
  await field.blur();
  await expect.poll(color).not.toBe(focused);
  expect((await field.boundingBox())!.height).toBeGreaterThanOrEqual(24);
});
  await field.focus();
  await expect(field).toHaveCSS("outline-style", "solid");
  expect((await field.boundingBox())!.height).toBeGreaterThanOrEqual(24);
});

test("the main tabs are large enough to hit", async ({ app, page }, info) => {
  test.skip(info.project.name !== "phone", "Wider screens have a rail");
  await app.openSignedIn("/home");
  const tab = page.getByRole("tab", { name: "Mood" });
  expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("zoomed to 400%, nothing lies over the way out and no words are lost", async ({ app, page }, info) => {
  test.skip(info.project.name !== "desktop", "400% of 1280 x 1024 leaves 320 x 256");
  await page.setViewportSize({ height: 256, width: 320 });
  await app.openSignedIn("/crisis");
  // `trial` fails when something else would get the press.
  await page.getByRole("button", { name: "Close crisis support" }).click({ trial: true });
  await page.goto("/mindful/breathing");
  await page.getByRole("button", { name: "Close breathing exercise" }).click({ trial: true });
  await signAsNew(page);
  await page.goto("/onboarding/tour");
  const title = page.getByRole("heading", { name: /Meet Solace/ });
  await title.scrollIntoViewIfNeeded();
  // It was in a box one line high that could not be scrolled.
  await expect(title).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Continue to next step" }).click();
  await expect(page.getByRole("progressbar", { name: "Step 2 of 4" })).toHaveCount(1);
});

test("high contrast keeps the switches and the bars", async ({ app, page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await app.openSignedIn("/notifications/reminders");
  const knob = page.getByRole("switch", { name: "Check in" }).locator(":scope > div:last-child > div");
  // Backgrounds are dropped in this mode; what is left is the border.
  await expect(knob).toHaveCSS("border-top-width", "11px");
  await expect(knob).not.toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
});

test("sign-up to the first page, with the keyboard alone", async ({ app, page }) => {
  await app.open("/auth/signup");
  /** Tab until the thing with this name has the focus. */
  const reach = async (name: string | RegExp, role: "button" | "checkbox" | "textbox" = "button") => {
    const target = page.getByRole(role, { name }).filter({ visible: true }).last();
    await expect(target).toBeVisible();
    for (let presses = 0; presses < 40; presses += 1) {
      if (await target.evaluate((element) => element === document.activeElement)) return;
      await page.keyboard.press("Tab");
    }
    throw new Error(`Tab never reached ${name}`);
  };
  await reach("Your name", "textbox");
  await page.keyboard.type("Ann");
  await reach("Email address", "textbox");
  await page.keyboard.type("ann@example.com");
  await reach("New password", "textbox");
  await page.keyboard.type("Synthetic1pass");
  await reach("Create account");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/agree$/);
  for (const box of [/About your AI companion/, /Privacy\./, /Terms of use\./]) {
    await reach(box, "checkbox");
    await page.keyboard.press("Space");
  }
  await reach("Agree and continue");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/onboarding/);
});
