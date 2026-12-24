/**
 * MoodStack adapter tests.
 *
 * Phase 0 removed the global `stacks/*` mocks that made every adapter
 * invisible to the suite; this is the first test to exercise one for real.
 *
 * The adapters are where the truthfulness contract is actually enforced or
 * broken: a screen can be perfectly honest about absent data and still show
 * fabricated numbers if its adapter manufactures them on the way in. These
 * tests drive the real MoodStack against a real (empty) repository.
 */

import React from "react";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { MoodStack } from "./MoodStack";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

/** Mount straight onto the writer route, with a route behind it to pop to. */
const SELECTOR_STATE = {
  index: 1,
  routes: [{ name: "MoodDashboard" }, { name: "MoodSelector" }],
};

describe("MoodStack — truthfulness with an empty repository", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  it("renders the mood empty state rather than a fabricated mood", async () => {
    const { getByTestId } = await renderWithRepos(<MoodStack />, {
      databaseName: "moodstack_empty_hero.db",
    });

    await waitFor(() => {
      expect(getByTestId("mood-hero-empty")).toBeTruthy();
    });
  });

  it("does not manufacture a weekly trend when nothing has been logged", async () => {
    const { getByTestId, queryByTestId } = await renderWithRepos(
      <MoodStack />,
      { databaseName: "moodstack_empty_chart.db" },
    );

    await waitFor(() => {
      expect(getByTestId("weekly-chart-empty")).toBeTruthy();
    });
    expect(queryByTestId("weekly-bar-chart")).toBeNull();
  });

  it("does not report an average score when there are no entries", async () => {
    const { getByTestId } = await renderWithRepos(<MoodStack />, {
      databaseName: "moodstack_empty_avg.db",
    });

    await waitFor(() => {
      // "No data" is the screen's honest fallback; "Avg 0/5" would be the
      // adapter inventing a score from nothing.
      expect(getByTestId("avg-score-text").props.children).toBe("No data");
    });
  });

  it("says that nothing is logged, not 'From 0 days', on the patterns page", async () => {
    const { findByText, queryByText } = await renderWithRepos(<MoodStack />, {
      databaseName: "moodstack_empty_insights.db",
      navigationState: { index: 1, routes: [{ name: "MoodDashboard" }, { name: "MoodInsights" }] },
    });

    expect(await findByText("Nothing logged yet")).toBeTruthy();
    expect(queryByText(/From 0 days/)).toBeNull();
  });

  it("shows real data once an entry exists", async () => {
    // Seed through the provider, then mount fresh: the dashboard hydrates on
    // mount (no focus-refresh yet — that lands in Phase 2.4).
    const seed = await renderWithRepos(<MoodStack />, {
      databaseName: "moodstack_with_entry.db",
    });
    await seed.repos.mood.create({ level: 5 });
    seed.unmount();

    const { getByTestId } = await renderWithRepos(<MoodStack />, {
      databaseName: "moodstack_with_entry.db",
    });

    await waitFor(() => {
      expect(getByTestId("mood-hero-label").props.children).toBe("Overjoyed");
    });
  });
});

/**
 * Phase 1.6 — write failures.
 *
 * `MoodSelectorRoute` used to run `void persist().finally(() => goBack())`
 * with a bare `catch {}` inside `persist`. A rejected `mood.create` therefore
 * closed the composer exactly as a successful save did: the user watched the
 * screen dismiss and believed the check-in was recorded. Navigating away IS
 * the optimistic update here, so rolling it back means staying put.
 */
describe("MoodStack — a failed write is surfaced, not swallowed", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await closeDatabase();
  });

  it("shows a failure toast when mood.create rejects", async () => {
    const { getByTestId, repos } = await renderWithRepos(<MoodStack />, {
      databaseName: "moodstack_write_fail_toast.db",
      navigationState: SELECTOR_STATE,
    });

    await waitFor(() => {
      expect(getByTestId("mood-selector-screen")).toBeTruthy();
    });
    jest
      .spyOn(repos.mood, "create")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(getByTestId("mood-radio-3"));
    fireEvent.press(getByTestId("log-mood-button"));

    await waitFor(() => {
      expect(getByTestId("write-failure-toast")).toBeTruthy();
    });
  });

  it("keeps the user on the composer instead of dismissing it as if saved", async () => {
    const { getByTestId, queryByTestId, repos } = await renderWithRepos(
      <MoodStack />,
      {
        databaseName: "moodstack_write_fail_stay.db",
        navigationState: SELECTOR_STATE,
      },
    );

    await waitFor(() => {
      expect(getByTestId("mood-selector-screen")).toBeTruthy();
    });
    jest
      .spyOn(repos.mood, "create")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(getByTestId("mood-radio-3"));
    fireEvent.press(getByTestId("log-mood-button"));

    await waitFor(() => {
      expect(getByTestId("write-failure-toast")).toBeTruthy();
    });
    expect(queryByTestId("mood-selector-screen")).not.toBeNull();
  });

  it("does not save a mood that nobody chose, but says what is missing", async () => {
    const view = await renderWithRepos(<MoodStack />, {
      databaseName: "moodstack_no_mood.db",
      navigationState: SELECTOR_STATE,
    });
    fireEvent.press(await view.findByTestId("log-mood-button"));
    expect(await view.findByText("Choose how you feel first, then save.")).toBeTruthy();
    expect(await view.repos.mood.list()).toHaveLength(0);
    fireEvent.press(view.getByTestId("mood-radio-2"));
    fireEvent.press(view.getByTestId("log-mood-button"));
    await waitFor(async () => expect(await view.repos.mood.list()).toMatchObject([{ level: 2 }]));
  });

  it("still dismisses the composer and persists when the write succeeds", async () => {
    const { getByTestId, queryByTestId, repos } = await renderWithRepos(
      <MoodStack />,
      {
        databaseName: "moodstack_write_ok.db",
        navigationState: SELECTOR_STATE,
      },
    );

    await waitFor(() => {
      expect(getByTestId("mood-selector-screen")).toBeTruthy();
    });

    fireEvent.press(getByTestId("mood-radio-3"));
    fireEvent.press(getByTestId("log-mood-button"));

    await waitFor(async () => {
      expect(await repos.mood.list({ limit: 5 })).toHaveLength(1);
    });
    await waitFor(() => {
      expect(queryByTestId("mood-selector-screen")).toBeNull();
    });
    expect(queryByTestId("write-failure-toast")).toBeNull();
  });

  it("asks before a changed face on a saved check-in is thrown away", async () => {
    const { repos, unmount } = await renderWithRepos(<MoodStack />, {
      databaseName: "moodstack_edit.db",
      navigationState: { index: 0, routes: [{ name: "MoodDashboard" }] },
    });
    const saved = await repos.mood.create({ createdAt: Date.now(), level: 2 });
    unmount();
    const view = await renderWithRepos(<MoodStack />, {
      databaseName: "moodstack_edit.db",
      navigationState: {
        index: 1,
        routes: [
          { name: "MoodDashboard" },
          { name: "MoodSelector", params: { entryId: saved.id } },
        ],
      } as never,
    });
    await waitFor(() =>
      expect(view.getByTestId("mood-radio-2").props.accessibilityState).toMatchObject({ checked: true }),
    );
    fireEvent.press(view.getByTestId("mood-radio-5"));
    fireEvent.press(view.getByTestId("close-button"));
    expect(await view.findByText("Don't save")).toBeTruthy();
    expect(view.queryByTestId("mood-selector-screen")).not.toBeNull();
  });
});
