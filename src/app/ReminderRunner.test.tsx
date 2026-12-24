import React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

import { closeDatabase, openDatabase } from "../shared/data/db";
import { createSqliteInboxRepository } from "../shared/data/repositories/InboxRepository";
import { askPermission, cancelAll, getPermission, schedule, showNow } from "../shared/reminders/deliver";
import { REMINDERS_KEY, type Reminder } from "../shared/reminders/reminders";
import { renderWithRepos } from "../test/renderWithRepos";
import { groupByDay, NotificationsStack } from "./navigation/stacks/NotificationsStack";
import type { Repositories } from "./providers/RepositoryProvider";
import { giveDueReminders, openReminder, ReminderRunner } from "./ReminderRunner";

jest.mock("../shared/reminders/deliver", () => ({
  askPermission: jest.fn(),
  cancelAll: jest.fn(),
  getPermission: jest.fn(),
  onOpened: jest.fn(() => () => undefined),
  schedule: jest.fn(),
  showNow: jest.fn(),
  worksWhenClosed: false,
}));

const NOW = new Date();
NOW.setHours(18, 30, 0, 0);
const on = (kind: Reminder["kind"]): Reminder => ({ enabled: true, hour: 18, kind, minute: 0, since: 0 });
const save = (repos: Repositories, ...reminders: Reminder[]) =>
  repos.settings.set({ key: REMINDERS_KEY, value: JSON.stringify(reminders) });

beforeEach(() => {
  jest.clearAllMocks();
  (getPermission as jest.Mock).mockResolvedValue("undecided");
  (askPermission as jest.Mock).mockResolvedValue("granted");
  for (const mock of [schedule, cancelAll, showNow]) (mock as jest.Mock).mockResolvedValue(undefined);
});
afterEach(() => closeDatabase());

describe("giving reminders", () => {
  it("gives each once, however often it looks and from however many tabs", async () => {
    const { repos } = await renderWithRepos(<></>, { databaseName: "reminders_once.db" });
    await save(repos, on("mood"), on("sleep"));
    await giveDueReminders(repos, NOW);
    await giveDueReminders(repos, NOW);
    expect((showNow as jest.Mock).mock.calls.map(([, kind]) => kind)).toEqual(["mood", "sleep"]);
    // A second tab that looked at the same moment finds the row taken.
    const [item] = await repos.inbox.list();
    const otherTab = createSqliteInboxRepository(await openDatabase("reminders_once.db"));
    expect(await otherTab.add(item!)).toBe(false);
    expect(await repos.inbox.unreadCount()).toBe(2);
  });

  it("leaves out what was done already today", async () => {
    const { repos } = await renderWithRepos(<></>, { databaseName: "reminders_done.db" });
    await save(repos, on("mood"), on("journal"));
    await repos.mood.create({ level: 3, createdAt: NOW.getTime() - 60_000 });
    await giveDueReminders(repos, NOW);
    expect((await repos.inbox.list()).map(({ kind }) => kind)).toEqual(["journal"]);
  });

  it("hands them to the phone on start, and takes them back on the way out", async () => {
    const view = await renderWithRepos(<ReminderRunner />, { databaseName: "reminders_run.db" });
    await waitFor(() => expect(schedule).toHaveBeenCalled());
    expect(cancelAll).not.toHaveBeenCalled();
    view.unmount();
    expect(cancelAll).toHaveBeenCalled();
  });

  it("opens the page each one is about", () => {
    const navigate = jest.fn();
    for (const kind of ["mood", "journal", "practice", "sleep"] as const) {
      openReminder({ navigate } as never, kind);
    }
    expect(JSON.stringify(navigate.mock.calls)).toMatch(
      /MoodSelector.*CreateJournalEntry.*MindfulnessLibrary.*wind-down/,
    );
  });
});

describe("the inbox", () => {
  it("sorts by day", () => {
    const item = (daysAgo: number, id: string) => {
      const due = new Date(NOW);
      due.setDate(due.getDate() - daysAgo);
      return { dueAt: due.getTime(), id, isRead: daysAgo > 0, kind: "mood" as const };
    };
    const groups = groupByDay([item(0, "a"), item(1, "b"), item(9, "c")], NOW);
    expect(groups.map(({ id, items }) => [id, items.map((entry) => entry.id)])).toEqual([
      ["today", ["a"]],
      ["yesterday", ["b"]],
      ["earlier", ["c"]],
    ]);
  });

  it("marks what was opened as read, and all at once", async () => {
    const view = await renderWithRepos(<NotificationsStack />, { databaseName: "inbox.db" });
    await waitFor(() => expect(view.getByTestId("inbox-empty-state")).toBeTruthy());
    await act(async () => {
      await view.repos.inbox.add({ dueAt: Date.now(), id: "one", kind: "mood" });
      await view.repos.inbox.add({ dueAt: Date.now(), id: "two", kind: "sleep" });
    });
    await waitFor(() => expect(view.getByText("2 new")).toBeTruthy());
    fireEvent.press(view.getByTestId("notification-row-one"));
    await waitFor(async () => expect(await view.repos.inbox.unreadCount()).toBe(1));
  });

  it("clears with one tap", async () => {
    const view = await renderWithRepos(<NotificationsStack />, { databaseName: "inbox_all.db" });
    await act(async () => void (await view.repos.inbox.add({ dueAt: Date.now(), id: "one", kind: "mood" })));
    await waitFor(() => expect(view.getByTestId("mark-all-read-button")).toBeTruthy());
    fireEvent.press(view.getByTestId("mark-all-read-button"));
    await waitFor(() => expect(view.getByText("You're all caught up")).toBeTruthy());
    expect(view.queryByTestId("mark-all-read-button")).toBeNull();
  });
});

describe("choosing reminders", () => {
  const open = async (databaseName: string) => {
    const view = await renderWithRepos(<NotificationsStack />, {
      databaseName,
      navigationState: { index: 0, routes: [{ name: "Reminders" }] },
    });
    await waitFor(() => expect(view.getByTestId("reminder-mood")).toBeTruthy());
    return view;
  };

  it("asks for permission when the first is switched on, and keeps the choice", async () => {
    const view = await open("choose.db");
    expect(askPermission).not.toHaveBeenCalled();
    fireEvent.press(view.getByTestId("reminder-mood"));
    await waitFor(() => expect(schedule).toHaveBeenCalled());
    expect(askPermission).toHaveBeenCalledTimes(1);
    expect(await view.repos.settings.getValue(REMINDERS_KEY)).toContain('"kind":"mood"');
    expect(view.getByText(/appear while Solace is open in a tab/)).toBeTruthy();
  });

  it("says what happens when notifications are refused", async () => {
    (askPermission as jest.Mock).mockResolvedValue("denied");
    const view = await open("refused.db");
    fireEvent.press(view.getByTestId("reminder-journal"));
    await waitFor(() => expect(view.getByText(/Notifications are blocked.*inbox/)).toBeTruthy());
    // Still on: it will wait in the inbox.
    expect(view.getByTestId("reminder-journal").props.accessibilityState.checked).toBe(true);
  });

  it("switches back when it could not be saved", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const view = await open("unsaved.db");
    jest.spyOn(view.repos.settings, "set").mockRejectedValue(new Error("full"));
    fireEvent.press(view.getByTestId("reminder-sleep"));
    await waitFor(() => expect(view.getByTestId("write-failure-toast")).toBeTruthy());
    expect(view.getByTestId("reminder-sleep").props.accessibilityState.checked).toBe(false);
    expect(schedule).not.toHaveBeenCalled();
  });
});
