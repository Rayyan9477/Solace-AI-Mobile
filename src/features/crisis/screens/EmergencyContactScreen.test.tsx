/**
 * EmergencyContactScreen tests.
 *
 * Three defects, all confirmed by reading the code before writing these:
 *
 *  1. The screen told the user their contact was "encrypted on this device".
 *     It is written as plaintext JSON into the SQLite settings table. False
 *     security claims are the worst class of untruth in this codebase — they
 *     invite reliance on protection that does not exist.
 *  2. It promised "one trusted person we can reach if our AI detects you may
 *     be in distress". Nothing reads the stored contact: `emergencyContact`
 *     appeared in exactly one file, this one. There is no automatic outreach,
 *     so the promise could not be kept.
 *  3. A failed save was swallowed by a bare `catch {}` whose own comment read
 *     "Persistence failure is silent". The user saw the form clear and assumed
 *     their crisis plan was recorded.
 *
 * On a mental-health product the first two are trust failures, not cosmetic
 * copy problems: someone in crisis may be counting on them.
 */

import React from "react";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { EmergencyContactScreen } from "./EmergencyContactScreen";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

describe("EmergencyContactScreen — truthful claims", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await closeDatabase();
  });

  it("does not claim the contact is encrypted", async () => {
    const { queryByText } = await renderWithRepos(<EmergencyContactScreen />, {
      databaseName: "emergency_encrypt.db",
    });
    await waitFor(() => expect(queryByText(/Who would you call/)).toBeTruthy());
    expect(queryByText(/encrypted/i)).toBeNull();
  });

  it("does not promise automatic outreach the app cannot perform", async () => {
    const { queryByText } = await renderWithRepos(<EmergencyContactScreen />, {
      databaseName: "emergency_promise.db",
    });
    await waitFor(() => expect(queryByText(/Who would you call/)).toBeTruthy());
    // "we can reach" / "we'll contact" imply the app reaches out on its own.
    expect(queryByText(/we can reach/i)).toBeNull();
    expect(queryByText(/detects you may be in distress/i)).toBeNull();
  });

  it("says where the contact is actually stored", async () => {
    const { getByTestId } = await renderWithRepos(<EmergencyContactScreen />, {
      databaseName: "emergency_storage.db",
    });
    await waitFor(() =>
      expect(getByTestId("storage-disclosure")).toBeTruthy(),
    );
    expect(getByTestId("storage-disclosure").props.children).toMatch(
      /only on this device/i,
    );
  });
});

describe("EmergencyContactScreen — save failures are surfaced", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await closeDatabase();
  });

  async function fillForm(view: Awaited<ReturnType<typeof renderWithRepos>>) {
    await waitFor(() => expect(view.getByTestId("name-input")).toBeTruthy());
    fireEvent.changeText(view.getByTestId("name-input"), "Sam Okonkwo");
    fireEvent.changeText(view.getByTestId("phone-input"), "555-0143");
  }

  it("confirms the save when it succeeds", async () => {
    const view = await renderWithRepos(<EmergencyContactScreen />, {
      databaseName: "emergency_save_ok.db",
    });
    await fillForm(view);
    fireEvent.press(view.getByTestId("save-button"));

    await waitFor(async () => {
      const raw = await view.repos.settings.getValue("emergencyContact");
      expect(raw).toContain("Sam Okonkwo");
    });
    expect(view.queryByTestId("write-failure-toast")).toBeNull();
  });

  it("tells the user when the save fails instead of failing silently", async () => {
    const view = await renderWithRepos(<EmergencyContactScreen />, {
      databaseName: "emergency_save_fail.db",
    });
    await fillForm(view);
    jest
      .spyOn(view.repos.settings, "set")
      .mockRejectedValue(new Error("disk full"));

    fireEvent.press(view.getByTestId("save-button"));

    await waitFor(() =>
      expect(view.getByTestId("write-failure-toast")).toBeTruthy(),
    );
  });

  it("does not show a saved confirmation when the save failed", async () => {
    const view = await renderWithRepos(<EmergencyContactScreen />, {
      databaseName: "emergency_save_fail2.db",
    });
    await fillForm(view);
    jest
      .spyOn(view.repos.settings, "set")
      .mockRejectedValue(new Error("disk full"));

    fireEvent.press(view.getByTestId("save-button"));

    await waitFor(() =>
      expect(view.getByTestId("write-failure-toast")).toBeTruthy(),
    );
    expect(view.queryByTestId("saved-banner")).toBeNull();
  });
});
