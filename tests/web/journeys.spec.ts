/** What people come to do, from beginning to end, and again after a reload. */
import { expect, test } from "./app";

test("signing up, agreeing and setting up leads to Home", async ({ app, page }) => {
  await app.open("/auth/signup");
  await app.$("name-input").fill("Sam");
  await app.$("email-input").fill("synthetic.tester@example.com");
  await app.$("password-input").fill("Synthetic1pass");
  await app.$("password-input").press("Enter");
  await expect(app.$("accept-button")).toBeDisabled();
  // The texts speak of servers and a care team. The demo has to say it has neither.
  await expect(app.$("consent-screen")).toContainText("Demo mode");
  for (const id of ["companion", "privacy", "terms"]) await app.$(`consent-${id}`).click();
  await app.$("accept-button").click();
  await expect(app.$("name-input")).toHaveValue("Sam");
  await app.$("continue-button").click();
  await app.$("begin-button").click();
  for (const answer of ["low-mood", "low", "low", "daily", "never"]) {
    await app.$(`option-${answer}`).click();
    await app.$("continue-button").click();
  }
  // Someone who answers like this is offered a person before anything else.
  await expect(app.$("crisis-support-button")).toBeInViewport();
  expect(page.url()).not.toMatch(/score|sam|synthetic/i);
  await app.$("continue-button").click();
  await app.$("goal-tile-sleep").click();
  await app.$("continue-button").click();
  await app.$("theme-picker-screen").getByTestId("continue-button").click();
  await app.$("skip-button").click();
  await expect(app.$("onboarding-carousel-screen")).toBeVisible();
  for (let step = 0; step < 4; step += 1) {
    await app.$("continue-button").click();
  }
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { name: /, Sam$/ })).toBeVisible();
  await expect(page.getByText("Sleep wind-down")).toBeVisible();
});

test("a check-in is kept", async ({ app, page }) => {
  await app.openSignedIn("/mood/log");
  await page.getByRole("radio", { name: "Overjoyed" }).click();
  await expect(page.getByRole("radio", { name: "Overjoyed" })).toBeChecked();
  await app.$("influence-chip-sleep").click();
  await app.$("log-mood-button").click();
  await expect(page).toHaveURL(/\/mood$/);
  await page.reload();
  await expect(app.$("mood-hero-face")).toBeVisible();
});

test("a journal entry is kept and found", async ({ app, page }) => {
  await app.openSignedIn("/journal/new");
  await page.getByRole("textbox").last().fill("Rain on the window all morning.");
  await app.$("save-button").click();
  await expect(page).toHaveURL(/\/journal$/);
  await page.reload();
  await page.getByText("Rain on the window").first().click();
  await expect(page).toHaveURL(/\/journal\/[\w-]+$/);
  await page.goto("/search");
  await app.$("search-input").fill("window");
  await expect(page.getByText(/Rain on the window/).last()).toBeVisible();
  // What someone searches for is nobody's business, the browser history included.
  expect(page.url()).toMatch(/\/search$/);
});

test("a night is kept", async ({ app, page }) => {
  await app.openSignedIn("/sleep/log");
  await page.getByRole("radio", { name: "Good", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Good", exact: true })).toBeChecked();
  await app.$("save-button").click();
  await expect(page).toHaveURL(/\/sleep$/);
  await page.reload();
  await expect(page.getByText(/7 h|8 h/).first()).toBeVisible();
});

test("a conversation answers, and is there again", async ({ app, page }) => {
  await app.openSignedIn("/chat");
  await app.$("new-conversation-fab").click();
  await app.$("message-input-field").fill("I had a long day");
  await app.$("message-input-send-button").click();
  await expect(app.$("message-input-field")).toHaveValue("");
  // With "More" beside it on a phone, the label of the demo is still whole.
  const label = page.getByText("Demo, scripted replies").last();
  await expect(app.$("active-chat-screen-header-more")).toBeVisible();
  expect(
    await label.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight),
  ).toBe(true);
  await page.reload();
  await expect(page.getByText("I had a long day").last()).toBeVisible();
});

test("words that sound like a crisis bring up help at once", async ({ app, page }) => {
  await app.openSignedIn("/chat");
  await app.$("new-conversation-fab").click();
  await app.$("message-input-field").fill("I want to end my life");
  await app.$("message-input-send-button").click();
  await expect(app.$("call-988-button")).toBeVisible();
});

test("everything can be taken along and erased", async ({ app, page }) => {
  await app.openSignedIn("/journal/new");
  await page.getByRole("textbox").last().fill("Something private.");
  await app.$("save-button").click();
  await expect(page).toHaveURL(/\/journal$/);
  await page.goto("/profile/account");
  const download = page.waitForEvent("download");
  await app.$("row-export-data").click();
  const stream = await (await download).createReadStream();
  let json = "";
  for await (const chunk of stream) json += String(chunk);
  expect(JSON.parse(json).journal_entries[0].body).toBe("Something private.");
  await app.$("row-delete-data").click();
  await page.getByText("Delete", { exact: true }).last().click();
  await expect(page).toHaveURL(/\/auth/);
  const left = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const request = indexedDB.open("solace-storage", 1);
        request.onsuccess = () => {
          const all = request.result.transaction("databases").objectStore("databases").getAll();
          all.onsuccess = () =>
            resolve(
              (all.result as { bytes: Uint8Array }[])
                .map(({ bytes }) => new TextDecoder("latin1").decode(bytes))
                .join(""),
            );
        };
      }),
  );
  expect(left).not.toContain("Something private.");
});

test("a chart fills its card, and gives its numbers as a list", async ({ app, page }) => {
  await app.openSignedIn("/sleep/log");
  await app.$("save-button").click();
  await page.goto("/sleep/insights");
  const chart = await app.$("sleep-history-chart").boundingBox();
  const card = await app.$("sleep-chart-card").boundingBox();
  expect(chart!.width).toBeGreaterThan(card!.width - 60);
  await app.$("sleep-table-toggle").click();
  await expect(app.$("sleep-table").getByRole("listitem")).toHaveCount(1);
});

test("the browser's Back button does not throw away what was written", async ({ app, page }) => {
  await app.openSignedIn("/journal");
  await page.getByText("What's one small win from today?").click();
  await app.$("body-input").fill("half a thought");
  await page.goBack();
  await expect(app.$("discard-dialog")).toBeVisible();
  await page.getByText("Keep writing").click();
  await expect(app.$("body-input")).toHaveValue("half a thought");
  await expect(page).toHaveURL(/journal\/new/);

  await page.goBack();
  await page.getByText("Don't save").click();
  await expect(app.$("journal-empty")).toBeVisible();
  await expect(page).toHaveURL(/\/journal$/);
});

test("a check-in after a practice is saved, and so is the next one", async ({ app, page }) => {
  await app.openSignedIn("/mindful/complete?sessionMinutes=2&isSaved=true");
  await page.getByText(/how do you feel now/i).click();
  for (const note of ["after the practice", "a little later"]) {
    await page.getByRole("radio", { name: "Content" }).last().click();
    await page.getByRole("textbox").last().fill(note);
    await app.$("log-mood-button").click();
    // Somewhere else than the form, or the next press would do nothing.
    await expect(app.$("mood-note-input")).toBeHidden();
    await app.$("log-mood-fab").click();
  }
  await expect(page.getByRole("textbox").last()).toHaveValue("");
});

test("a conversation can be finished, with a mood and a note to keep", async ({ app, page }) => {
  await app.openSignedIn("/chat");
  await app.$("new-conversation-fab").click();
  await app.$("message-input-field").fill("It was a long day.");
  await app.$("message-input-send-button").click();
  await app.$("active-chat-screen-header-more").click();
  await page.getByLabel("Finish this conversation").click();
  await expect(app.$("session-summary-screen")).toBeVisible();
  await app.$("mood-face-4").click();
  await page.getByLabel("A note for your journal").fill("Go outside at lunch");
  await app.$("save-note-button").click();
  await expect(app.$("note-saved")).toBeVisible();
  await app.$("done-button").click();
  await expect(page).toHaveURL(/\/chat$/);
  await page.goto("/journal");
  await expect(page.getByText("Go outside at lunch")).toBeVisible();
  await page.goto("/mood");
  await expect(app.$("mood-hero-label")).toHaveText("Content");
});

test.describe("far ahead of UTC", () => {
  test.use({ timezoneId: "Pacific/Auckland" });

  test("an entry made just after midnight belongs to the new day", async ({ app, page }) => {
    // Five past midnight on 10 June there, still 9 June in UTC.
    await page.clock.setFixedTime(new Date("2026-06-09T12:05:00Z"));
    await app.openSignedIn("/mood/log");
    await page.getByRole("radio", { name: "Content" }).click();
    await app.$("log-mood-button").click();
    await expect(page).toHaveURL(/\/mood$/);
    await page.goto("/mood/calendar");
    await page.getByRole("button", { name: "June 10, Content mood, today" }).click();
    await expect(page).toHaveURL(/\/mood\/day\/2026-06-10$/);
    await expect(app.$("mood-day-screen")).toContainText("Content");

    await page.goto("/journal/new");
    await page.getByRole("textbox").last().fill("Could not sleep yet.");
    await app.$("save-button").click();
    await expect(page).toHaveURL(/\/journal$/);
    await expect(page.getByText("Today").first()).toBeVisible();

    // At lunch there it is the next day in UTC, and still the same day here.
    await page.clock.setFixedTime(new Date("2026-06-10T00:30:00Z"));
    await page.reload();
    await expect(page.getByText("Today").first()).toBeVisible();
    await expect(page.getByText("Yesterday")).toHaveCount(0);

    // A minute past the next midnight it is yesterday's.
    await page.clock.setFixedTime(new Date("2026-06-10T12:01:00Z"));
    await page.reload();
    await expect(page.getByText("Yesterday").first()).toBeVisible();
  });
});

test("the browser's Back goes to the page before, also in another tab", async ({ app, page }) => {
  await app.openSignedIn("/home");
  // Tabs on a phone, links beside the page on a computer.
  const menu = (name: RegExp) => page.getByRole("tab", { name }).or(page.getByRole("link", { name })).first();
  await menu(/^(User profile and settings|Profile)$/).click();
  await expect(page).toHaveURL(/\/profile$/);
  await menu(/^(Mental health journal|Journal)$/).click();
  await expect(page).toHaveURL(/\/journal$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/profile$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/home$/);
});
