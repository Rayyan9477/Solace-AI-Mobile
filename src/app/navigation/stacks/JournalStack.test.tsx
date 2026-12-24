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
import { act, fireEvent, waitFor } from "@testing-library/react-native";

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

describe("JournalStack — what is being written", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  const write = async (databaseName: string) => {
    const view = await renderWithRepos(<JournalStack />, {
      databaseName,
      navigationState: {
        index: 1,
        routes: [{ name: "JournalList" }, { name: "CreateJournalEntry" }],
      },
    });
    await waitFor(() => expect(view.getByTestId("body-input")).toBeTruthy());
    return view;
  };

  it("saves the newest text even when Save is pressed before the page has caught up", async () => {
    const view = await write("journal_quick.db");
    // The button as it was drawn before anything was typed.
    const { onPress, onClick } = view.getByTestId("save-button").props;
    fireEvent.changeText(view.getByTestId("body-input"), "typed just now");
    await act(async () => (onPress ?? onClick)({ nativeEvent: {}, stopPropagation: () => undefined }));
    await waitFor(async () => expect(await view.repos.journal.list()).toHaveLength(1));
  });

  it("is one entry, however often Save is pressed", async () => {
    const view = await write("journal_twice.db");
    fireEvent.changeText(view.getByTestId("body-input"), "once");
    fireEvent.press(view.getByTestId("save-button"));
    fireEvent.press(view.getByTestId("save-button"));
    await waitFor(() => expect(view.queryByTestId("body-input")).toBeNull());
    expect(await view.repos.journal.list()).toHaveLength(1);
  });

  it("asks before throwing it away", async () => {
    const view = await write("journal_discard.db");
    fireEvent.changeText(view.getByTestId("body-input"), "half a thought");
    fireEvent.press(view.getByTestId("close-button"));
    fireEvent.press(view.getByText("Keep writing"));
    expect(view.getByTestId("body-input").props.value).toBe("half a thought");
    fireEvent.press(view.getByTestId("close-button"));
    fireEvent.press(view.getByText("Don't save"));
    await waitFor(() => expect(view.queryByTestId("body-input")).toBeNull());
    expect(await view.repos.journal.list()).toHaveLength(0);
  });

  it("is there again after the app went away in the middle of it", async () => {
    const view = await write("journal_draft.db");
    fireEvent.changeText(view.getByTestId("body-input"), "An hour of writing");
    await waitFor(async () => expect(await view.repos.drafts.read("journal")).not.toBeNull(), { timeout: 4000 });
    view.unmount();

    const again = await write("journal_draft.db");
    await waitFor(() => expect(again.getByTestId("body-input").props.value).toBe("An hour of writing"));
    expect(again.getByTestId("draft-back-toast")).toBeTruthy();
    fireEvent.press(again.getByTestId("save-button"));
    await waitFor(() => expect(again.queryByTestId("body-input")).toBeNull());
    expect(await again.repos.drafts.read("journal")).toBeNull();
    expect(await again.repos.journal.list()).toHaveLength(1);
  });

  it("does not come back when someone chose not to save it", async () => {
    const view = await write("journal_draft_gone.db");
    fireEvent.changeText(view.getByTestId("body-input"), "Better not");
    await waitFor(async () => expect(await view.repos.drafts.read("journal")).not.toBeNull(), { timeout: 4000 });
    fireEvent.press(view.getByTestId("close-button"));
    fireEvent.press(view.getByText("Don't save"));
    await waitFor(async () => expect(await view.repos.drafts.read("journal")).toBeNull());
  });

  it("saves an entry that is only a title", async () => {
    const view = await write("journal_title.db");
    fireEvent.changeText(view.getByTestId("title-input"), "A good day");
    fireEvent.press(view.getByTestId("save-button"));
    await waitFor(async () =>
      expect(await view.repos.journal.list()).toMatchObject([{ body: "", title: "A good day" }]),
    );
  });

  it("does not close on a mood without any words, but says what is missing", async () => {
    const view = await write("journal_moodonly.db");
    fireEvent.press(view.getByTestId("mood-level-2"));
    fireEvent.press(view.getByTestId("save-button"));
    expect(await view.findByTestId("entry-empty-toast")).toBeTruthy();
    expect(view.getByTestId("body-input")).toBeTruthy();
  });
});

describe("JournalStack — changing an entry", () => {
  afterEach(closeDatabase);

  const open = async (databaseName: string) => {
    const first = await renderWithRepos(<JournalStack />, { databaseName });
    let id = "";
    await act(async () => {
      ({ id } = await first.repos.journal.create({
        body: "It rained.",
        hashtags: ["calm"],
        moodLevel: 2,
        title: "Tuesday",
      }));
    });
    first.unmount();
    const view = await renderWithRepos(<JournalStack />, {
      databaseName,
      navigationState: {
        index: 1,
        routes: [{ name: "JournalList" }, { name: "EditJournalEntry", params: { entryId: id } }],
      },
    });
    await waitFor(() => expect(view.getByTestId("body-input").props.value).toBe("It rained."));
    return { id, view };
  };

  it("takes a title, a mood and tags away when they are removed", async () => {
    const { id, view } = await open("journal_clear.db");
    fireEvent.changeText(view.getByTestId("title-input"), "");
    fireEvent.press(view.getByTestId("mood-level-2"));
    fireEvent.press(view.getByTestId("hashtag-chip-calm"));
    fireEvent.press(view.getByTestId("save-button"));
    await waitFor(() => expect(view.queryByTestId("body-input")).toBeNull());
    const entry = await view.repos.journal.byId(id);
    expect(entry?.title).toBeUndefined();
    expect(entry?.moodLevel).toBeUndefined();
    expect(entry?.hashtags ?? []).toEqual([]);
  });

  it.each([
    ["title", (view: Awaited<ReturnType<typeof open>>["view"]) =>
      fireEvent.changeText(view.getByTestId("title-input"), "Wednesday")],
    ["mood", (view: Awaited<ReturnType<typeof open>>["view"]) =>
      fireEvent.press(view.getByTestId("mood-level-5"))],
  ])("asks before a changed %s is lost", async (name, change) => {
    const { view } = await open(`journal_ask_${name}.db`);
    change(view);
    fireEvent.press(view.getByTestId("close-button"));
    expect(view.getByText("Keep writing")).toBeTruthy();
  });

  it("does not ask when nothing was changed", async () => {
    const { view } = await open("journal_noask.db");
    fireEvent.press(view.getByTestId("close-button"));
    await waitFor(() => expect(view.queryByTestId("body-input")).toBeNull());
  });

  it("says so when the entry is not there", async () => {
    const view = await renderWithRepos(<JournalStack />, {
      navigationState: {
        index: 1,
        routes: [{ name: "JournalList" }, { name: "EditJournalEntry", params: { entryId: "nope" } }],
      },
    });
    expect(await view.findByTestId("journal-entry-missing")).toBeTruthy();
  });
});
