/**
 * DashboardStack adapter tests.
 *
 * Phase 1.6 — write failures. The home check-in was the worst of the ten
 * swallowed writes to look at, because it left the wrong thing on screen:
 * `setPendingMood(m)` ran before `mood.create()` and `.catch(() => undefined)`
 * never undid it. A rejected write therefore left the tapped face highlighted
 * forever — the UI asserting a check-in that does not exist in the database.
 *
 * Before this file the adapter had no test of any kind.
 */

import React from "react";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { DashboardStack } from "./DashboardStack";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

describe("DashboardStack — the home check-in write", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await closeDatabase();
  });

  it("shows a failure toast when the check-in write rejects", async () => {
    const { getByTestId, repos } = await renderWithRepos(<DashboardStack />, {
      databaseName: "dashboardstack_write_fail_toast.db",
    });

    await waitFor(() => {
      expect(getByTestId("mood-selector")).toBeTruthy();
    });
    jest
      .spyOn(repos.mood, "create")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(getByTestId("mood-face-4"));

    await waitFor(() => {
      expect(getByTestId("write-failure-toast")).toBeTruthy();
    });
  });

  it("rolls the optimistic selection back so the face is not left highlighted", async () => {
    const { getByTestId, repos } = await renderWithRepos(<DashboardStack />, {
      databaseName: "dashboardstack_write_fail_rollback.db",
    });

    await waitFor(() => {
      expect(getByTestId("mood-selector")).toBeTruthy();
    });
    // The faces are radios, so the chosen one is carried by
    // `accessibilityState.checked` — `selected` is the tab/list-row state and
    // announces nothing on a radio.
    expect(getByTestId("mood-face-4").props.accessibilityState.checked).toBe(
      false,
    );
    jest
      .spyOn(repos.mood, "create")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(getByTestId("mood-face-4"));

    await waitFor(() => {
      expect(getByTestId("write-failure-toast")).toBeTruthy();
    });
    expect(getByTestId("mood-face-4").props.accessibilityState.checked).toBe(
      false,
    );
  });

  it("keeps the selection and persists when the write succeeds", async () => {
    const { getByTestId, queryByTestId, repos } = await renderWithRepos(
      <DashboardStack />,
      { databaseName: "dashboardstack_write_ok.db" },
    );

    await waitFor(() => {
      expect(getByTestId("mood-selector")).toBeTruthy();
    });

    fireEvent.press(getByTestId("mood-face-4"));

    await waitFor(async () => {
      expect(await repos.mood.list({ limit: 5 })).toHaveLength(1);
    });
    expect(getByTestId("mood-face-4").props.accessibilityState.checked).toBe(
      true,
    );
    expect(queryByTestId("write-failure-toast")).toBeNull();
  });
});
