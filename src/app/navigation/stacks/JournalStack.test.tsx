/**
 * JournalStack adapter tests.
 *
 * Phase 1.6 — write failures. `TextJournalComposerScreenAdapter` ran
 * `void persist().finally(() => navigation.goBack())` with a bare `catch {}`
 * inside `persist`. A rejected `journal.create` closed the composer and threw
 * the draft away, indistinguishable from a successful save. Of the ten
 * swallowed writes this is the one that destroys the most user-authored text,
 * so the fix has to do more than toast: the composer must stay open with the
 * draft intact.
 */

import React from "react";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { JournalStack } from "./JournalStack";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

/** Mount straight onto the composer, with the list behind it to pop to. */
const COMPOSER_STATE = {
  index: 1,
  routes: [{ name: "JournalList" }, { name: "CreateJournalEntry" }],
};

describe("JournalStack — a failed write is surfaced, not swallowed", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await closeDatabase();
  });

  it("shows a failure toast when journal.create rejects", async () => {
    const { getByTestId, repos } = await renderWithRepos(<JournalStack />, {
      databaseName: "journalstack_write_fail_toast.db",
      navigationState: COMPOSER_STATE,
    });

    await waitFor(() => {
      expect(getByTestId("text-journal-composer-screen")).toBeTruthy();
    });
    fireEvent.changeText(getByTestId("body-input"), "Today felt lighter.");
    jest
      .spyOn(repos.journal, "create")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(getByTestId("save-button"));

    await waitFor(() => {
      expect(getByTestId("write-failure-toast")).toBeTruthy();
    });
  });

  it("keeps the composer open with the draft intact", async () => {
    const { getByTestId, repos } = await renderWithRepos(<JournalStack />, {
      databaseName: "journalstack_write_fail_draft.db",
      navigationState: COMPOSER_STATE,
    });

    await waitFor(() => {
      expect(getByTestId("text-journal-composer-screen")).toBeTruthy();
    });
    fireEvent.changeText(getByTestId("body-input"), "Today felt lighter.");
    jest
      .spyOn(repos.journal, "create")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(getByTestId("save-button"));

    await waitFor(() => {
      expect(getByTestId("write-failure-toast")).toBeTruthy();
    });
    expect(getByTestId("text-journal-composer-screen")).toBeTruthy();
    expect(getByTestId("body-input").props.value).toBe("Today felt lighter.");
  });

  it("closes the composer and persists when the write succeeds", async () => {
    const { getByTestId, queryByTestId, repos } = await renderWithRepos(
      <JournalStack />,
      {
        databaseName: "journalstack_write_ok.db",
        navigationState: COMPOSER_STATE,
      },
    );

    await waitFor(() => {
      expect(getByTestId("text-journal-composer-screen")).toBeTruthy();
    });
    fireEvent.changeText(getByTestId("body-input"), "Today felt lighter.");

    fireEvent.press(getByTestId("save-button"));

    await waitFor(async () => {
      expect(await repos.journal.list({ limit: 5 })).toHaveLength(1);
    });
    await waitFor(() => {
      expect(queryByTestId("text-journal-composer-screen")).toBeNull();
    });
    expect(queryByTestId("write-failure-toast")).toBeNull();
  });
});
