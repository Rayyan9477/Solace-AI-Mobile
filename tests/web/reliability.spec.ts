/** When something is missing, broken or in the wrong hands. */
import { expect, test } from "./app";

const EVERYWHERE = [
  "/home", "/mood", "/mood/log", "/mood/calendar", "/mood/insights", "/chat", "/chat/thoughts",
  "/journal", "/journal/new", "/profile", "/profile/account", "/sleep", "/mindful",
  "/mindful/breathing", "/notifications", "/search",
];

for (const path of EVERYWHERE) {
  test(`two presses to a call from ${path}`, async ({ app, page }) => {
    await app.openSignedIn(path);
    await expect(page.locator('[data-testid$="-skeleton"]:visible')).toHaveCount(0);
    // In the title bar on a phone, in the menu on a computer.
    const help = app.$("help-button").or(app.$("rail-support")).filter({ visible: true }).last();
    await expect(help).toBeInViewport({ ratio: 1 });
    await help.click();
    await expect(app.$("call-988-button")).toBeInViewport({ ratio: 1 });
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
  const journal = second.locator('[data-testid="journal-header"]:visible');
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

test("a damaged diary goes back to its copy, and says so until it is read", async ({ app, page }) => {
  await app.openSignedIn("/journal/new");
  const write = async (text: string): Promise<void> => {
    await page.goto("/journal/new");
    await app.$("body-input").fill(text);
    await app.$("save-button").click();
    await expect(page).toHaveURL(/\/journal$/);
  };
  await write("The first day");
  await page.reload();
  await expect(page.getByText("The first day")).toBeVisible();
  await write("After the copy");
  // Far away from the app, which would write it again.
  await page.goto("/manifest.json");
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const request = indexedDB.open("solace-storage", 1);
        request.onsuccess = () => {
          const transaction = request.result.transaction("databases", "readwrite");
          const store = transaction.objectStore("databases");
          const read = store.get("solace.db");
          read.onsuccess = () =>
            store.put({ ...read.result, bytes: read.result.bytes.slice(0, 5000) }, "solace.db");
          transaction.oncomplete = () => {
            request.result.close();
            done();
          };
        };
      }),
  );
  await page.goto("/journal");
  await expect(app.$("recovery-notice")).toContainText("copy from today");
  await expect(page.getByText("The first day")).toBeVisible();
  await expect(page.getByText("After the copy")).toHaveCount(0);
  await page.reload();
  await app.$("recovery-notice-action").click();
  await expect(app.$("recovery-notice")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("The first day")).toBeVisible();
  await expect(app.$("recovery-notice")).toHaveCount(0);
});

test("says that the diary is still opening, and then keeps what was saved meanwhile", async ({ app, page }) => {
  let arrive: () => void = () => undefined;
  const isThere = new Promise<void>((done) => (arrive = done));
  await page.route("**/*.wasm", async (route) => {
    await isThere;
    await route.continue();
  });
  await app.openSignedIn("/journal/new");
  await app.$("body-input").fill("Written on a slow train");
  await app.$("save-button").click();
  await expect(app.$("opening-notice")).toBeVisible({ timeout: 10_000 });
  arrive();
  await expect(page).toHaveURL(/\/journal$/);
  await expect(page.getByText("Written on a slow train")).toBeVisible();
  await expect(app.$("opening-notice")).toHaveCount(0);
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
  await expect(app.$("reminder-mood-time")).toContainText(/\b6:00 PM/);
  // The switch moves at once; the page is only left once it is saved.
  await expect(page.getByTestId("announcements")).toHaveText("Saved");
  await page.goto("/home");
  await expect(app.$("notifications-button")).toBeVisible();
  await expect(app.$("notifications-button-dot")).toBeHidden();
  await page.clock.fastForward(11 * 60_000);
  await expect(app.$("notifications-button-dot")).toBeVisible();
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
