/** The build with accounts, against imitated servers. */
import type { BrowserContext, Page } from "@playwright/test";

import { App, expect, test as base } from "./app";
import { Servers } from "./servers";

const PASSWORD = "Synthetic1pass";

const test = base.extend<{ servers: Servers }>({
  servers: async ({ context }, use) => {
    const servers = new Servers();
    await servers.listen(context);
    await use(servers);
  },
});

async function signIn(page: Page, email: string, keep = false): Promise<void> {
  const app = new App(page);
  await page.goto("/auth/signin");
  await app.$("email-input").fill(email);
  await app.$("password-input").fill(PASSWORD);
  if (keep) await app.$("keep-signed-in").click();
  await app.$("sign-in-button").click();
}

/** As someone who went through onboarding on this device before. */
async function skipOnboarding(context: BrowserContext, ...ids: string[]): Promise<void> {
  await context.addInitScript((users) => {
    for (const id of users) localStorage.setItem(`@solace/onboarding_complete/${id}`, "true");
  }, ids);
}

async function writeEntry(page: Page, text: string): Promise<void> {
  const app = new App(page);
  await page.goto("/journal/new");
  await page.locator("textarea:visible").fill(text);
  await app.$("save-button").click();
  await expect(page).toHaveURL(/\/journal$/);
}

test("signing up, agreeing, and coming back later without a connection", async ({
  app, context, page, servers,
}) => {
  await page.goto("/auth/signup");
  await app.$("name-input").fill("Ann");
  await app.$("email-input").fill("ann@example.com");
  await app.$("password-input").fill(PASSWORD);
  await app.$("keep-signed-in").click();
  await app.$("sign-up-button").click();
  await expect(page).toHaveURL(/\/agree$/);
  await skipOnboarding(context, "id-Ann");
  for (const box of await page.getByRole("checkbox").all()) {
    if (!(await box.isChecked())) await box.click();
  }
  await page.getByRole("button", { name: /agree|continue/i }).last().click();
  await expect(page).toHaveURL(/\/onboarding/);
  expect(servers.accounts.get("ann@example.com")!.consents.length).toBeGreaterThan(3);
  await page.goto("/home");
  await writeEntry(page, "Ann was here.");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).length))
    .toBeGreaterThan(0);
  await page.close();

  await context.setOffline(true);
  const later = await context.newPage();
  await later.goto("/journal");
  await expect(later.getByText("Ann was here.").first()).toBeVisible();
});

test("without being asked to stay, the session ends with the tab", async ({
  app, context, page, servers,
}) => {
  servers.add("ann@example.com", "Ann");
  await skipOnboarding(context, "id-Ann");
  await signIn(page, "ann@example.com");
  await expect(page).toHaveURL(/\/home$/);
  await page.reload();
  await expect(app.$("notifications-button")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/journal");
  await expect(other).toHaveURL(/\/auth/);
});

test("two people on one browser see only their own", async ({ app, context, page, servers }) => {
  servers.add("ann@example.com", "Ann");
  servers.add("bob@example.com", "Bob");
  await skipOnboarding(context, "id-Ann", "id-Bob");
  await signIn(page, "ann@example.com");
  await expect(page).toHaveURL(/\/home$/);
  await writeEntry(page, "Ann's secret.");
  await page.goto("/profile/account");
  // A page behind another one does not move, and the dialog has to slide in.
  await page.bringToFront();
  await app.$("sign-out-button").click();
  await page.getByRole("button", { exact: true, name: "Sign out" }).last().click();
  await expect(page).toHaveURL(/\/auth/);

  // Nobody is signed in: nothing personal opens, whatever the address.
  for (const path of ["/sleep/log", "/journal", "/search", "/crisis/contact"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/auth|\/crisis/);
    await expect(app.$("save-button")).toBeHidden();
    await expect(page.getByLabel("Contact name")).toBeHidden();
  }

  await signIn(page, "bob@example.com");
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/journal");
  await expect(app.$("journal-header")).toBeVisible();
  await expect(page.getByText("Ann's secret.")).toHaveCount(0);
});

test("tabs share a session without losing it, and sign out together", async ({
  app, context, page, servers,
}) => {
  servers.tokenSeconds = 5;
  servers.add("ann@example.com", "Ann");
  await skipOnboarding(context, "id-Ann");
  await signIn(page, "ann@example.com", true);
  await expect(page).toHaveURL(/\/home$/);
  const second = await context.newPage();
  await second.goto("/chat");
  await second.waitForLoadState("networkidle");
  for (let round = 0; round < 3; round += 1) {
    await Promise.all([page.reload(), second.reload()]);
    // Leaving while new tokens are on their way loses them: nothing helps that.
    await Promise.all([page, second].map((tab) => tab.waitForLoadState("networkidle")));
  }
  for (const tab of [page, second]) {
    await expect(new App(tab).$("rail-chat")).toBeVisible();
    await tab.waitForLoadState("networkidle");
  }
  expect(servers.count("POST /auth/refresh")).toBeGreaterThan(3);
  expect(servers.hasRevoked).toBe(false);
  await page.goto("/profile/account");
  // A page behind another one does not move, and the dialog has to slide in.
  await page.bringToFront();
  await app.$("sign-out-button").click();
  await page.getByRole("button", { exact: true, name: "Sign out" }).last().click();
  await expect(new App(second).$("sign-in-notice")).toContainText("signed out in another tab");
});

test("help is there while the server is slow to answer", async ({ context, page, servers }) => {
  servers.add("ann@example.com", "Ann");
  await skipOnboarding(context, "id-Ann");
  await signIn(page, "ann@example.com", true);
  await expect(page).toHaveURL(/\/home$/);
  await page.evaluate(() => localStorage.removeItem("@solace/consent/id-Ann"));
  servers.consentAnswer = new Promise(() => undefined);
  await page.reload();
  const app = new App(page);
  await expect(app.$("checking-account")).toBeVisible();
  await app.$("crisis-support-link").click();
  await expect(app.$("call-988-button")).toBeVisible();
});

test("a message in crisis brings up help and nothing else, also when it is refused", async ({
  app, context, page, servers,
}) => {
  servers.add("ann@example.com", "Ann");
  servers.answerChat = () => ({ json: { error: { code: "CONSENT_REQUIRED" } }, status: 403 });
  await skipOnboarding(context, "id-Ann");
  await signIn(page, "ann@example.com");
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/chat");
  await app.$("new-conversation-fab").click();
  await app.$("message-input-field").fill("I don’t want to live");
  await app.$("message-input-send-button").click();
  await expect(app.$("call-988-button")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(app.$("call-988-button")).toBeVisible();
  await expect(page).toHaveURL(/\/crisis$/);
});

test("a refused sign-in offers a new confirmation link", async ({ app, page, servers }) => {
  await signIn(page, "nobody@example.com");
  await app.$("confirm-email-link").click();
  await expect(page.getByText("nobody@example.com")).toBeVisible();
  await page.getByRole("button", { name: /send.*again|resend|new link/i }).click();
  await expect.poll(() => servers.count("POST /auth/resend-verification")).toBe(1);
  // The server sends nothing to a confirmed or unknown address, and does not say.
  await expect(app.$("form-message")).toContainText("If this address still needs confirming");
});

test("the address in our emails opens the sign-in page", async ({ app, page }) => {
  await app.open("/login");
  await expect(app.$("sign-in-button").or(page.getByRole("button", { name: /^sign in$/i }))).toBeVisible();
});

test("signing out can take the diary off a shared computer", async ({ app, context, page, servers }) => {
  servers.add("ann@example.com", "Ann");
  await skipOnboarding(context, "id-Ann");
  await signIn(page, "ann@example.com");
  await expect(page).toHaveURL(/\/home$/);
  await writeEntry(page, "Only here.");
  await page.goto("/profile/account");
  await app.$("sign-out-button").click();
  await page.getByRole("button", { name: "Erase and sign out" }).click();
  await expect(page).toHaveURL(/\/auth/);
  await signIn(page, "ann@example.com");
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/journal");
  await expect(app.$("journal-empty")).toBeVisible();
  await expect(page.getByText("Only here.")).toHaveCount(0);
});

test("a fault is reported without anything someone wrote", async ({ app, context, page, servers }) => {
  servers.add("ann@example.com", "Ann");
  const reports: string[] = [];
  await context.route("https://errors.solace.test/**", (route) => {
    reports.push(route.request().postData() ?? "");
    return route.fulfill({ status: 204 });
  });
  await skipOnboarding(context, "id-Ann");
  await signIn(page, "ann@example.com");
  await expect(page).toHaveURL(/\/home$/);
  await expect(app.$("notifications-button")).toBeVisible();
  await page.evaluate(() => {
    window.dispatchEvent(
      new ErrorEvent("error", { error: new TypeError("Ann wrote: I hate my job") }),
    );
  });
  await expect.poll(() => reports.length).toBe(1);
  expect(JSON.parse(reports[0]!)).toMatchObject({ kind: "TypeError", operation: "uncaught" });
  expect(reports[0]).not.toMatch(/Ann|job/);
});

test("a message from whoever runs Solace also reaches a saved copy", async ({ context, page }) => {
  await context.route("**/status.json", (route) =>
    route.fulfill({ json: { message: "Chat is off from 22:00 to 23:00." } }),
  );
  await page.goto("/auth/signin");
  await expect(page.getByText("Chat is off from 22:00 to 23:00.")).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  // The host answers with an error page: the saved app opens, and still says so.
  await page.waitForFunction(async () => (await caches.keys()).length > 0);
  await context.route("**/auth/signin", (route) => route.fulfill({ body: "Down", status: 503 }));
  await page.reload();
  await expect(page.getByText("Chat is off from 22:00 to 23:00.")).toBeVisible();
});

async function signedIn(context: BrowserContext, page: Page, servers: Servers): Promise<void> {
  servers.add("ann@example.com", "Ann");
  await skipOnboarding(context, "id-Ann");
  await signIn(page, "ann@example.com", true);
  await expect(page).toHaveURL(/\/home$/);
}

async function startChat(page: Page): Promise<void> {
  await page.goto("/chat");
  await new App(page).$("new-conversation-fab").click();
  await expect(page).toHaveURL(/\/chat\/s-1$/);
  // Its history has arrived.
  await expect(new App(page).$("message-input-field")).toBeVisible();
}

async function say(page: Page, text: string): Promise<void> {
  const app = new App(page);
  await app.$("message-input-field").fill(text);
  await app.$("message-input-send-button").click();
}

test("a reply arrives, and the conversation is there after a reload", async ({
  app, context, page, servers,
}) => {
  await signedIn(context, page, servers);
  await startChat(page);
  await say(page, "Work was long today");
  await expect(page.getByText("I hear you: Work was long today", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("I hear you: Work was long today", { exact: true })).toBeVisible();
  await expect(app.$("message-list").getByText("Work was long today", { exact: true })).toBeVisible();
});

test("a message that did not go through can be sent again", async ({
  app, context, page, servers,
}) => {
  app.expected.push(/status of 500/);
  await signedIn(context, page, servers);
  await startChat(page);
  servers.answerChat = () => ({ json: {}, status: 500 });
  await say(page, "Are you there?");
  await expect(app.$("send-failure")).toContainText("your message didn't send");
  servers.answerChat = () => undefined;
  await app.$("send-failure-retry").click();
  await expect(page.getByText("I hear you: Are you there?", { exact: true })).toBeVisible();
  await expect(app.$("send-failure")).toBeHidden();
  expect(servers.conversations[0]!.messages).toHaveLength(2);
});

test("when only the answer got lost, sending again does not send twice", async ({
  app, context, page, servers,
}) => {
  app.expected.push(/ERR_CONNECTION_RESET/);
  await signedIn(context, page, servers);
  await startChat(page);
  servers.losesReply = true;
  await say(page, "Did you get this?");
  await app.$("send-failure-retry").click();
  await expect(page.getByText("I hear you: Did you get this?", { exact: true })).toBeVisible();
  expect(servers.count("POST /orchestrator/chat")).toBe(1);
});

test("a web page in place of an answer is a failure, not a reply, and signs nobody out", async ({
  app, context, page, servers,
}) => {
  app.expected.push(/status of 502/);
  await signedIn(context, page, servers);
  await startChat(page);
  // A hotel's sign-in page comes as a success, a broken proxy's as an error.
  for (const status of [200, 502]) {
    servers.webPage = { body: "<html><body>Welcome to our Wi-Fi</body></html>", status };
    await say(page, `Hello ${status}`);
    await expect(app.$("send-failure")).toBeVisible();
    await expect(page.getByText(/Wi-Fi/)).toHaveCount(0);
    servers.webPage = undefined;
    await app.$("send-failure-retry").click();
    await expect(page.getByText(`I hear you: Hello ${status}`, { exact: true })).toBeVisible();
  }
});

test("starting the app while the servers send web pages keeps the diary open", async ({
  app, context, page, servers,
}) => {
  app.expected.push(/status of 502/);
  servers.add("ann@example.com", "Ann");
  await skipOnboarding(context, "id-Ann");
  await signIn(page, "ann@example.com", true);
  await expect(page).toHaveURL(/\/home$/);
  await writeEntry(page, "Before the outage.");
  servers.webPage = { body: "<html>Bad gateway</html>", status: 502 };
  await page.reload();
  await expect(page.getByText("Before the outage.").first()).toBeVisible();
  servers.webPage = undefined;
  await page.reload();
  await expect(page.getByText("Before the outage.").first()).toBeVisible();
});

test("an answer without the parts it should have is a failure one can repeat", async ({
  app, context, page, servers,
}) => {
  await signedIn(context, page, servers);
  await startChat(page);
  for (const json of [{}, { response: null }, { response: 7, session_id: [] }]) {
    servers.answerChat = () => ({ json });
    await say(page, "Anyone?");
    await expect(app.$("send-failure")).toBeVisible();
    await page.reload();
  }
  servers.answerChat = () => undefined;
  await say(page, "Now?");
  await expect(page.getByText(/I hear you: .*Now\?/s).last()).toBeVisible();
});

test("what was being written is there again when the session ended meanwhile", async ({
  app, context, page, servers,
}) => {
  app.expected.push(/status of 401/);
  await signedIn(context, page, servers);
  await startChat(page);
  servers.endSessions("id-Ann");
  await say(page, "This took me an hour to write.");
  await expect(app.$("sign-in-notice")).toBeVisible();
  await app.$("email-input").fill("ann@example.com");
  await app.$("password-input").fill(PASSWORD);
  await app.$("sign-in-button").click();
  await expect(page).toHaveURL(/\/chat\/s-1$/);
  await expect(app.$("message-input-field")).toHaveValue("This took me an hour to write.");
  await app.$("message-input-send-button").click();
  await expect(page.getByText("I hear you: This took me an hour to write.", { exact: true })).toBeVisible();
});

test("a session that ends while help is open leads back to the talk, not to help again", async ({
  app, context, page, servers,
}) => {
  app.expected.push(/status of 401/);
  await signedIn(context, page, servers);
  await startChat(page);
  servers.endSessions("id-Ann");
  await say(page, "I want to end it all");
  await expect(app.$("call-988-button")).toBeVisible();
  await app.$("close-button").click();
  await app.$("email-input").fill("ann@example.com");
  await app.$("password-input").fill(PASSWORD);
  await app.$("sign-in-button").click();
  await expect(app.$("message-input-field")).toBeVisible();
  await expect(app.$("call-988-button")).toHaveCount(0);
});

test("a reply is shown as text, whatever is in it", async ({ app, context, page, servers }) => {
  await signedIn(context, page, servers);
  await startChat(page);
  const reply = `<img src=x onerror="document.title='taken'"> ${"long".repeat(400)} \u202Eabc 👨‍👩‍👧 ${"\n".repeat(20)}end`;
  servers.answerChat = () => ({
    json: {
      agents_used: [], intent: "support", intent_confidence: 0.9, metadata: {},
      processing_time_ms: 1, response: reply, safety_flags: {},
      session_id: servers.conversations[0]!.sessionId, thread_id: servers.conversations[0]!.threadId,
    },
  });
  await say(page, "Go on");
  await expect(page.getByText(/<img src=x/).last()).toBeVisible();
  expect(await page.title()).not.toBe("taken");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(app.$("message-input-field")).toBeInViewport();
});

test("without a connection a message waits, and goes once it is back", async ({
  app, context, page, servers,
}) => {
  await signedIn(context, page, servers);
  await startChat(page);
  servers.isDown = true;
  await context.setOffline(true);
  await expect(app.$("offline-notice")).toContainText("Conversations need a connection");
  await say(page, "Still with me?");
  await expect(app.$("send-failure")).toContainText("We can't reach Solace");
  servers.isDown = false;
  await context.setOffline(false);
  await expect(app.$("offline-notice")).toBeHidden();
  await app.$("send-failure-retry").click();
  await expect(page.getByText("I hear you: Still with me?", { exact: true })).toBeVisible();
});

test("new agreements are asked for over the conversation, and nothing typed is lost", async ({
  app, context, page, servers,
}) => {
  await signedIn(context, page, servers);
  await startChat(page);
  servers.answerChat = () => ({ json: { error: { code: "CONSENT_REQUIRED" } }, status: 403 });
  await say(page, "Can we talk about sleep?");
  await expect(app.$("consent-screen")).toBeVisible();
  const before = servers.accounts.get("ann@example.com")!.consents.length;
  for (const box of (await page.getByRole("checkbox").all()).slice(0, 3)) await box.click();
  servers.answerChat = () => undefined;
  await app.$("accept-button").click();
  await expect(app.$("consent-screen")).toBeHidden();
  expect(servers.accounts.get("ann@example.com")!.consents.length).toBeGreaterThan(before);
  await expect(app.$("message-list").getByText("Can we talk about sleep?")).toBeVisible();
  await app.$("send-failure-retry").click();
  await expect(page.getByText("I hear you: Can we talk about sleep?", { exact: true })).toBeVisible();
});

test("the link in the email confirms the address, once", async ({ app, page, servers }) => {
  servers.add("ann@example.com", "Ann");
  servers.links.set("confirm-1", "ann@example.com");
  const link = "/verify-email?user_id=id-Ann&token=confirm-1";
  await app.open(link);
  await expect(page.getByText("Your email is confirmed")).toBeVisible();
  // Not the opening pages again, where "Get started" would mean a second sign-up.
  await app.$("continue-button").click();
  await expect(page).toHaveURL(/\/auth\/signin$/);
  await expect(app.$("sign-in-button")).toBeVisible();
  app.expected.push(/status of 400/);
  await page.goto(link);
  await expect(app.$("form-error")).toContainText("expired or was already used");
  await expect(app.$("new-link-button")).toBeVisible();
});

test("a forgotten password is replaced through the emailed link", async ({
  app, context, page, servers,
}) => {
  servers.add("ann@example.com", "Ann");
  await skipOnboarding(context, "id-Ann");
  await page.goto("/auth/forgot-password");
  await app.$("email").locator("input").fill("ann@example.com");
  await app.$("send-link-button").click();
  await expect.poll(() => [...servers.links.keys()]).toEqual(["reset-1"]);

  await page.goto("/reset-password?token=reset-1");
  await app.$("new-password").locator("input").fill("Another1synthetic");
  await app.$("save-password-button").click();
  await expect(app.$("password-changed-screen")).toBeVisible();
  expect(servers.accounts.get("ann@example.com")!.password).toBe("Another1synthetic");
  await app.$("continue-button").click();
  await page.goto("/auth/signin");
  await app.$("email-input").fill("ann@example.com");
  await app.$("password-input").fill("Another1synthetic");
  await app.$("sign-in-button").click();
  await expect(page).toHaveURL(/\/home$/);
});

test("changing the password asks for the old one and keeps this device signed in", async ({
  app, context, page, servers,
}) => {
  await signedIn(context, page, servers);
  await page.goto("/profile/password");
  await app.$("current-password").locator("input").fill("Wrong1password");
  await app.$("new-password").locator("input").fill("Another1synthetic");
  await app.$("save-password-button").click();
  await expect(page.getByText("That isn't your current password")).toBeVisible();
  await app.$("current-password").locator("input").fill(PASSWORD);
  await app.$("save-password-button").click();
  await expect(app.$("password-changed-screen")).toBeVisible();
  expect(servers.accounts.get("ann@example.com")!.password).toBe("Another1synthetic");
  // Still signed in: the server takes what this device sends.
  await startChat(page);
});

test("deleting the account needs the password and leaves nothing behind", async ({
  app, context, page, servers,
}) => {
  // Today's service has no address for asking for the password again.
  app.expected.push(/status of 404/);
  await signedIn(context, page, servers);
  await writeEntry(page, "Gone with the account.");
  await page.goto("/profile/account");
  await app.$("row-delete-account").click();
  await app.$("delete-password").locator("input").fill("Wrong1password");
  await page.getByRole("button", { exact: true, name: "Delete account" }).last().click();
  await expect(page.getByText("That isn't your current password")).toBeVisible();
  expect(servers.accounts.has("ann@example.com")).toBe(true);
  await app.$("delete-password").locator("input").fill(PASSWORD);
  await page.getByRole("button", { exact: true, name: "Delete account" }).last().click();
  await expect(app.$("sign-in-notice")).toContainText("Your account is deleted");
  expect(servers.accounts.has("ann@example.com")).toBe(false);

  // Someone who signs up again with the same name finds an empty diary.
  servers.add("ann@example.com", "Ann");
  await skipOnboarding(context, "id-Ann");
  await signIn(page, "ann@example.com");
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/journal");
  await expect(app.$("journal-empty")).toBeVisible();
});

test("a session the server has ended leads to sign-in, and the diary is kept", async ({
  app, context, page, servers,
}) => {
  await signedIn(context, page, servers);
  await writeEntry(page, "Still mine.");
  servers.endSessions("id-Ann");
  await page.reload();
  await expect(app.$("sign-in-notice")).toContainText(/signed out|sign in again|session/i);
  await expect(page.getByText("Still mine.")).toHaveCount(0);
  await signIn(page, "ann@example.com");
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/journal");
  await expect(page.getByText("Still mine.").first()).toBeVisible();
});

test("Enter with a wrong password leaves the keyboard in the field", async ({ app, page, servers }) => {
  servers.add("bo@example.com", "Bo");
  await page.goto("/auth/signin");
  await app.$("email-input").fill("bo@example.com");
  await app.$("password-input").fill("Wrong1password");
  await app.$("password-input").press("Enter");
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(app.$("password-input")).toBeFocused();
});
