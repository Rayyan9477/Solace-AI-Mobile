/** What someone saved can be seen again, corrected and deleted, one by one. */
import React from "react";
import { act, fireEvent, waitFor, within } from "@testing-library/react-native";

import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";
import { localDateKey } from "@/shared/utils/dates";
import { ChatStack } from "./ChatStack";
import { DashboardStack } from "./DashboardStack";
import { CheckStack } from "./CheckStack";
import { JournalStack } from "./JournalStack";
import { MoodStack } from "./MoodStack";
import { SleepStack } from "./SleepStack";

afterEach(() => closeDatabase());

const NOW = new Date();
const at = (hours: number, daysAgo = 0): number =>
  new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - daysAgo, hours).getTime();

async function openDay() {
  const seeded = await renderWithRepos(<MoodStack />, { databaseName: "day.db" });
  let id = "";
  await act(async () => {
    ({ id } = await seeded.repos.mood.create({
      createdAt: at(9),
      influences: ["sleep"],
      level: 2,
      note: "slept badly",
    }));
    await seeded.repos.mood.create({ createdAt: at(8), level: 5 });
    await seeded.repos.mood.create({ createdAt: at(9, 1), level: 1, note: "the day before" });
  });
  seeded.unmount();
  const view = await renderWithRepos(<MoodStack />, {
    databaseName: "day.db",
    navigationState: {
      index: 1,
      routes: [
        { name: "MoodDashboard" },
        { name: "MoodDay", params: { date: localDateKey(at(9)) } },
      ],
    },
  });
  return { id, view };
}

it("shows a day's check-ins with their notes, and no other day's", async () => {
  const { view } = await openDay();
  expect(await view.findByText("slept badly")).toBeTruthy();
  expect(view.getByText("Overjoyed")).toBeTruthy();
  expect(view.queryByText("the day before")).toBeNull();
});

it("changes a check-in where it is, and can take the note away", async () => {
  const { id, view } = await openDay();
  fireEvent.press(await view.findByTestId(`change-${id}`));
  const note = await view.findByPlaceholderText("What's on your mind?");
  await waitFor(() => expect(note.props.value).toBe("slept badly"));
  fireEvent.changeText(note, "");
  fireEvent.press(view.getByTestId("mood-radio-4"));
  fireEvent.press(view.getByTestId("log-mood-button"));
  await waitFor(async () => expect((await view.repos.mood.byId(id))?.level).toBe(4));
  const entry = await view.repos.mood.byId(id);
  expect(entry?.note ?? "").toBe("");
  expect(entry?.influences).toEqual(["sleep"]);
  expect(entry?.createdAt).toBe(at(9));
  expect(await view.repos.mood.list()).toHaveLength(3);
});

it("deletes one check-in, after asking", async () => {
  const { id, view } = await openDay();
  fireEvent.press(await view.findByTestId(`delete-${id}`));
  fireEvent.press(view.getByText("Keep it"));
  expect(await view.repos.mood.byId(id)).not.toBeNull();
  fireEvent.press(view.getByTestId(`delete-${id}`));
  fireEvent.press(within(view.getByTestId("confirm-delete")).getByText("Delete"));
  await waitFor(() => expect(view.queryByText("slept badly")).toBeNull());
  expect(await view.repos.mood.list()).toHaveLength(2);
});

it("deletes a journal entry, after asking", async () => {
  const seeded = await renderWithRepos(<JournalStack />, { databaseName: "entry.db" });
  let id = "";
  await act(async () => {
    ({ id } = await seeded.repos.journal.create({ body: "to be gone" }));
  });
  seeded.unmount();
  const view = await renderWithRepos(<JournalStack />, {
    databaseName: "entry.db",
    navigationState: {
      index: 1,
      routes: [{ name: "JournalList" }, { name: "JournalEntryDetail", params: { entryId: id } }],
    },
  });
  fireEvent.press(await view.findByTestId("delete-entry-button"));
  fireEvent.press(view.getByText("Delete"));
  await waitFor(async () => expect(await view.repos.journal.list()).toHaveLength(0));
  expect(await view.findByTestId("journal-empty")).toBeTruthy();
});

it("opens any night from the list, to correct it", async () => {
  const seeded = await renderWithRepos(<SleepStack />, { databaseName: "nights.db" });
  const date = localDateKey(at(7, 2));
  await act(async () => {
    await seeded.repos.sleep.create({
      bedtime: at(-1, 2),
      date,
      feelings: ["foggy"],
      quality: 2,
      wokeUp: at(7, 2),
    });
  });
  seeded.unmount();
  const view = await renderWithRepos(<SleepStack />, {
    databaseName: "nights.db",
    navigationState: { index: 1, routes: [{ name: "SleepDashboard" }, { name: "SleepInsights" }] },
  });
  fireEvent.press(await view.findByTestId(`night-${date}`));
  expect(await view.findByText("That night you slept")).toBeTruthy();
  await waitFor(() =>
    expect(view.getByTestId("feeling-chip-foggy").props.accessibilityState.selected).toBe(true),
  );
});

it("deletes a conversation, after asking", async () => {
  const seeded = await renderWithRepos(<ChatStack />, { databaseName: "talk.db" });
  let id = "";
  await act(async () => {
    ({ id } = await seeded.repos.chat.createConversation({ mode: "general" }));
    await seeded.repos.chat.appendMessage({ content: "a word", conversationId: id, role: "user" });
  });
  seeded.unmount();
  const view = await renderWithRepos(<ChatStack />, {
    databaseName: "talk.db",
    navigationState: {
      index: 1,
      routes: [{ name: "ChatsList" }, { name: "ActiveChat", params: { conversationId: id } }],
    },
  });
  fireEvent.press(await view.findByLabelText("More"));
  fireEvent.press(view.getByLabelText("Delete this conversation"));
  fireEvent.press(view.getByText("Delete"));
  await waitFor(async () => expect(await view.repos.chat.listConversations()).toHaveLength(0));
  expect(await view.findByTestId("empty-state-text")).toBeTruthy();
});

it("keeps what was being written when the page is left and opened again", async () => {
  const view = await renderWithRepos(<ChatStack />, { databaseName: "draft.db" });
  fireEvent.press(await view.findByTestId("new-conversation-fab"));
  fireEvent.changeText(await view.findByTestId("message-input-field"), "not sent yet");
  fireEvent.press(view.getByTestId("active-chat-screen-header-back"));
  const [conversation] = await view.repos.chat.listConversations();
  fireEvent.press(await view.findByTestId(`conversation-row-${conversation!.id}`));
  await waitFor(() =>
    expect(view.getByTestId("message-input-field").props.value).toBe("not sent yet"),
  );
});

it("keeps when the short check was done", async () => {
  const view = await renderWithRepos(<CheckStack />);
  fireEvent.press(await view.findByTestId("begin-button"));
  for (const answer of ["sleep", "neutral", "mixed", "sometimes", "weekly"]) {
    fireEvent.press(await view.findByTestId(`option-${answer}`));
    fireEvent.press(view.getByTestId("continue-button"));
  }
  expect(await view.findByTestId("recommendations-section")).toBeTruthy();
  await waitFor(async () =>
    expect(Number(await view.repos.settings.getValue("solaceScoreAt"))).toBeGreaterThan(at(0)),
  );
});

it("deletes a score kept from before when Home meets it", async () => {
  const view = await renderWithRepos(<DashboardStack />);
  await view.repos.settings.set({ key: "solaceScore", value: "12" });
  view.unmount();
  const again = await renderWithRepos(<DashboardStack />);
  await waitFor(async () => expect(await again.repos.settings.getValue("solaceScore")).toBeNull());
});
