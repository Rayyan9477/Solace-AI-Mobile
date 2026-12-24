/** WCAG 2.1 AA as far as a machine can tell, and use without a mouse. */
import AxeBuilder from "@axe-core/playwright";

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
