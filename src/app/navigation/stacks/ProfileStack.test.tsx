/**
 * ProfileStack adapter tests (Phase 1.1e).
 *
 * `AccountSettingsRoute` used to render the screen with nothing but three
 * deprecated no-op props, so every account showed "Rayyan Ahmed",
 * "rayyan@solace.ai", a "Plus Annual" subscription and Face ID reported as on.
 *
 * Ordering note: the adapter change landed before these tests, because removing
 * the deprecated props from the screen's prop type made `tsc` fail at this call
 * site and the fix was forced there and then. Writing the test first would have
 * been the correct order. The failability of the second test is real rather
 * than assumed: it seeds `profile.name`/`profile.email` and asserts they reach
 * the screen, which the previous pass-nothing adapter could not have satisfied.
 */

import React from "react";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { useAuth } from "../../AuthContext";
import { ProfileStack } from "./ProfileStack";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

/** Mount straight onto the settings write surface. */
const NOTIFICATION_SETTINGS_STATE = {
  index: 1,
  routes: [
    { name: "ProfileDashboard" },
    { name: "ProfileNotificationSettings" },
  ],
};

describe("ProfileStack — truthfulness with no account data", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  it("does not greet the user by an invented name", async () => {
    const { getByTestId, queryByText } = await renderWithRepos(
      <ProfileStack />,
      { databaseName: "profilestack_empty.db" },
    );

    await waitFor(() => {
      expect(getByTestId("profile-dashboard-screen")).toBeTruthy();
    });
    expect(queryByText("Rayyan Ahmed")).toBeNull();
    expect(getByTestId("profile-name").props.children).toBe("Your profile");
  });

  it("does not claim premium membership or unread notifications", async () => {
    const { getByTestId, queryByTestId, queryByText } = await renderWithRepos(
      <ProfileStack />,
      { databaseName: "profilestack_premium.db" },
    );

    await waitFor(() => {
      expect(getByTestId("profile-dashboard-screen")).toBeTruthy();
    });
    expect(queryByTestId("premium-chip")).toBeNull();
    expect(queryByText("3")).toBeNull();
  });

  it("reads the stored account profile once one exists", async () => {
    const seed = await renderWithRepos(<ProfileStack />, {
      databaseName: "profilestack_stored.db",
    });
    await seed.repos.settings.set({ key: "profile.name", value: "Sam Okonkwo" });
    await seed.repos.settings.set({
      key: "profile.email",
      value: "sam@example.com",
    });
    seed.unmount();

    const { getByTestId } = await renderWithRepos(<ProfileStack />, {
      databaseName: "profilestack_stored.db",
    });

    await waitFor(() => {
      expect(getByTestId("profile-name").props.children).toBe("Sam Okonkwo");
    });
    expect(getByTestId("avatar-initial").props.children).toBe("S");
  });
});

/**
 * Phase 1.6 — the settings write path.
 *
 * `handleToggle` flipped the switch locally, then fired `settings.set()` and
 * logged a rejection to `console.warn` under `__DEV__` only. In a release
 * build a rejected write produced nothing at all, and the switch stayed in its
 * new position — so the user saw "daily check-ins off" while the database
 * still said on, and the next launch silently flipped it back.
 */
describe("ProfileStack — a failed settings write is surfaced and rolled back", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await closeDatabase();
  });

  it("shows a failure toast when settings.set rejects", async () => {
    const { getByTestId, repos } = await renderWithRepos(<ProfileStack />, {
      databaseName: "profilestack_settings_fail_toast.db",
      navigationState: NOTIFICATION_SETTINGS_STATE,
    });

    await waitFor(() => {
      expect(getByTestId("notification-settings-screen")).toBeTruthy();
    });
    jest
      .spyOn(repos.settings, "set")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(getByTestId("toggle-sound"));

    await waitFor(() => {
      expect(getByTestId("write-failure-toast")).toBeTruthy();
    });
  });

  it("returns the switch to its persisted position", async () => {
    const { getByTestId, repos } = await renderWithRepos(<ProfileStack />, {
      databaseName: "profilestack_settings_fail_rollback.db",
      navigationState: NOTIFICATION_SETTINGS_STATE,
    });

    await waitFor(() => {
      expect(getByTestId("notification-settings-screen")).toBeTruthy();
    });
    expect(getByTestId("toggle-sound").props.accessibilityState.checked).toBe(
      true,
    );
    jest
      .spyOn(repos.settings, "set")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(getByTestId("toggle-sound"));

    await waitFor(() => {
      expect(getByTestId("write-failure-toast")).toBeTruthy();
    });
    expect(getByTestId("toggle-sound").props.accessibilityState.checked).toBe(
      true,
    );
  });

  it("keeps the new position and persists when the write succeeds", async () => {
    const { getByTestId, queryByTestId, repos } = await renderWithRepos(
      <ProfileStack />,
      {
        databaseName: "profilestack_settings_ok.db",
        navigationState: NOTIFICATION_SETTINGS_STATE,
      },
    );

    await waitFor(() => {
      expect(getByTestId("notification-settings-screen")).toBeTruthy();
    });

    fireEvent.press(getByTestId("toggle-sound"));

    await waitFor(async () => {
      expect(await repos.settings.getValue("notif.sound")).toBe("false");
    });
    expect(getByTestId("toggle-sound").props.accessibilityState.checked).toBe(
      false,
    );
    expect(queryByTestId("write-failure-toast")).toBeNull();
  });
});

describe("ProfileStack — account settings", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  it("signs out from the settings screen", async () => {
    const signOut = jest.fn();
    const mockUseAuth = useAuth as unknown as jest.Mock;
    const original = mockUseAuth.getMockImplementation();
    mockUseAuth.mockImplementation(() => ({ ...original?.(), signOut }));
    try {
      const { findByTestId } = await renderWithRepos(<ProfileStack />, {
        databaseName: "profilestack_signout.db",
        navigationState: {
          index: 1,
          routes: [{ name: "ProfileDashboard" }, { name: "AccountSettings" }],
        },
      });
      fireEvent.press(await findByTestId("sign-out-button"));
      expect(signOut).toHaveBeenCalledTimes(1);
    } finally {
      mockUseAuth.mockImplementation(original);
    }
  });
});
