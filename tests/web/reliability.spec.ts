/** When something is missing, broken or in the wrong hands. */
import type { Locator } from "@playwright/test";

import { expect, test } from "./app";

const EVERYWHERE = [
  "/home", "/mood", "/mood/log", "/mood/calendar", "/mood/insights", "/chat", "/chat/thoughts",
  "/journal", "/journal/new", "/profile", "/profile/account", "/sleep", "/mindful",
  "/mindful/breathing", "/notifications", "/search",
];

for (const path of EVERYWHERE) {
  test(`help is at most two steps away from ${path}`, async ({ app, page }) => {
    await app.openSignedIn(path);
    const named = (name: RegExp) =>
      page
        .getByRole("button", { name })
        .or(page.getByRole("link", { name }))
        .or(page.getByRole("tab", { name }))
        .filter({ visible: true });
    const help = named(/get help|crisis support/i);
    const out = named(/^(home|close|go back|back)\b/i);
    // Behind an open dialog something can be seen, but not pressed.
    const press = async (controls: Locator): Promise<boolean> => {
      await expect(help.or(out).first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await expect(page.locator('[data-testid$="-skeleton"]:visible')).toHaveCount(0);
      for (const control of (await controls.all()).reverse()) {
        if (await control.click({ timeout: 700 }).then(() => true, () => false)) return true;
      }
      return false;
    };
    if (!(await press(help))) {
      expect(await press(out), `a way out of ${path}`).toBe(true);
      expect(await press(help), `one step out of ${path}`).toBe(true);
    }
    await expect(app.$("call-988-button")).toBeVisible();
  });
}

test("help is on every page before the app itself", async ({ app, page }) => {
  await app.openSignedIn("/auth/welcome", { hasCompletedOnboarding: false, isAuthenticated: false });
  await expect(app.$("crisis-support-link")).toBeVisible();
  await page.evaluate(() =>
    localStorage.setItem(
      "@solace/auth_state",
      JSON.stringify({ hasCompletedOnboarding: false, hasConsented: true, isAuthenticated: true }),
    ),
  );
  for (const step of ["name", "assessment", "goals", "theme", "emergency-contact", "tour"]) {
    await page.goto(`/onboarding/${step}`);
    await expect(app.$("onboarding-crisis-link"), step).toBeInViewport();
  }
  await app.$("onboarding-crisis-link").click();
  await expect(app.$("call-988-button")).toBeVisible();
});

test("a new version works on a device that is full", async ({ app, context, page }) => {
  await app.openSignedIn("/home");
  await page.evaluate(() => navigator.serviceWorker.ready);
  const [worker] = context.serviceWorkers();
  await worker!.evaluate(async () => {
    // What the worker of the last version has: none of the new files, and no room.
    for (const name of await caches.keys()) await caches.delete(name);
    Cache.prototype.put = () => Promise.reject(new DOMException("full", "QuotaExceededError"));
  });
  await page.reload();
  await expect(app.$("notifications-button")).toBeVisible();
});

test("the lock is for every tab", async ({ app, context, page }) => {
  await app.openSignedIn("/profile/lock");
  const second = await context.newPage();
  await second.goto("/journal");
  const journal = second.getByText(/Your story/).first();
  await expect(journal).toBeVisible();
  await app.$("pin-input").fill("2468");
  await app.$("pin-again-input").fill("2468");
  await app.$("lock-submit-button").click();
  await app.$("lock-now-button").click();
  for (const tab of [page, second]) {
    await expect(tab.locator('[data-testid="lock-screen"]:visible')).toBeVisible();
  }
  await expect(journal).toBeHidden();
});

test("help needs no account, no storage and no connection", async ({ app, context, page }) => {
  await app.open("/auth/welcome");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).length))
    .toBeGreaterThan(0);
  await context.setOffline(true);
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("denied", "SecurityError");
    };
  });
  await page.goto("/crisis");
  await app.$("call-988-button").click();
  await expect(app.$("number-to-dial")).toContainText("988");
});

test("an unknown address leads home", async ({ app, page }) => {
  await app.openSignedIn("/no/such/page");
  await app.$("not-found-home-button").click();
  await expect(page).toHaveURL(/\/home$/);
});

test("nonsense in the browser's storage does not stop the app", async ({ app, page }) => {
  await page.addInitScript(() => localStorage.setItem("@solace/auth_state", "{broken"));
  await app.open("/");
  await expect(page.getByText(/Sign in|Get started/i).first()).toBeVisible({ timeout: 15_000 });
});

test("opens and saves without a connection", async ({ app, context, page }) => {
  await app.openSignedIn("/home");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).length))
    .toBeGreaterThan(0);
  await context.setOffline(true);
  await page.goto("/journal/new");
  await page.locator("textarea:visible").fill("Written on a train.");
  await app.$("save-button").click();
  await expect(page).toHaveURL(/\/journal$/);
  await page.reload();
  await expect(page.getByText("Written on a train.").first()).toBeVisible();
});

test("says so when nothing can be saved", async ({ app, page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("denied", "SecurityError");
    };
  });
  await app.openSignedIn("/home");
  await expect(app.$("storage-notice")).toBeVisible();
});

test("the lock hides everything but help", async ({ app, page }) => {
  await app.openSignedIn("/profile/lock");
  await app.$("pin-input").fill("2468");
  await app.$("pin-again-input").fill("2468");
  await app.$("lock-submit-button").click();
  await expect(app.$("lock-now-button")).toBeVisible();
  await page.goto("/journal");
  await expect(app.$("lock-screen")).toBeVisible();
  await expect(app.$("journal-dashboard-screen")).toBeHidden();
  await app.$("crisis-support-link").click();
  await expect(app.$("call-988-button")).toBeVisible();
  await app.$("close-button").click();
  // Its own address leads there without a stop at the PIN.
  await page.goto("/crisis");
  await expect(app.$("call-988-button")).toBeVisible();
  await expect(app.$("lock-screen")).toBeHidden();
  await app.$("close-button").click();
  await expect(app.$("lock-screen")).toBeVisible();
  await app.$("pin-input").click();
  await page.keyboard.type("2468");
  await page.keyboard.press("Enter");
  await expect(app.$("lock-screen")).toBeHidden();
});

test("a reminder comes at its time, once, and opens the right page", async ({ app, context, page }) => {
  await context.grantPermissions(["notifications"]);
  const time = new Date();
  time.setHours(17, 50, 0, 0);
  await page.clock.install({ time });
  await app.openSignedIn("/notifications/reminders");
  await app.$("reminder-mood").click();
  await expect(app.$("reminder-mood-time")).toContainText("06:00 PM");
  // The switch moves at once; the page is only left once it is saved.
  await expect(page.getByTestId("announcements")).toHaveText("Saved");
  await page.goto("/home");
  await expect(app.$("notifications-button")).toBeVisible();
  await expect(app.$("notification-dot")).toBeHidden();
  await page.clock.fastForward(11 * 60_000);
  await expect(app.$("notification-dot")).toBeVisible();
  await page.clock.fastForward(5 * 60_000);
  await app.$("notifications-button").click();
  await expect(page.getByText("1 new")).toBeVisible();
  await page.locator('[data-testid^="notification-row-"]:visible').click();
  await expect(page).toHaveURL(/\/mood\/log/);
});

test("talks to no other server", async ({ app, page }) => {
  const elsewhere: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.hostname !== "localhost") elsewhere.push(url.host);
  });
  await app.openSignedIn("/home");
  for (const path of ["/chat", "/mindful/soundscapes", "/crisis"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(elsewhere).toEqual([]);
});

test("the licenses can be read, also without a connection once they were opened", async ({ app, page, context }) => {
  await app.openSignedIn("/profile");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await app.$("row-licenses").click();
  await expect(app.$("license-react")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await app.$("license-react").click();
  await expect(page.getByText(/Permission is hereby granted/)).toBeVisible();
});
