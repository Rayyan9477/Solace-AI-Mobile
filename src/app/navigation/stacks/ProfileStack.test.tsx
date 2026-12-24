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
import { Linking } from "react-native";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

import { useAuth } from "../../AuthContext";
import { ProfileStack } from "./ProfileStack";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

/** Mount straight onto the settings write surface. */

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

describe("ProfileStack — account settings", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  const openSettings = async (databaseName: string, signOut: () => void) => {
    const original = jest.mocked(useAuth).getMockImplementation()!;
    jest.mocked(useAuth).mockImplementation(() => ({ ...original(), signOut }));
    const view = await renderWithRepos(<ProfileStack />, {
      databaseName,
      navigationState: {
        index: 1,
        routes: [{ name: "ProfileDashboard" }, { name: "AccountSettings" }],
      },
    });
    await act(async () => {
      await view.repos.mood.create({ level: 2 });
    });
    fireEvent.press(await view.findByTestId("sign-out-button"));
    return { restore: () => jest.mocked(useAuth).mockImplementation(original), view };
  };

  it("asks before it signs out, and leaves the diary", async () => {
    const signOut = jest.fn();
    const { restore, view } = await openSettings("profilestack_signout.db", signOut);
    expect(signOut).not.toHaveBeenCalled();
    fireEvent.press(view.getByText("Stay"));
    expect(signOut).not.toHaveBeenCalled();
    fireEvent.press(view.getByTestId("sign-out-button"));
    fireEvent.press(view.getAllByText("Sign out").at(-1)!);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(await view.repos.mood.list()).toHaveLength(1);
    restore();
  });

  it("can take the diary off a shared computer on the way out", async () => {
    const signOut = jest.fn();
    const { restore, view } = await openSettings("profilestack_erase.db", signOut);
    fireEvent.press(view.getByText("Erase and sign out"));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    expect(await view.repos.mood.list()).toEqual([]);
    restore();
  });

  it("stays signed in when it cannot erase", async () => {
    const signOut = jest.fn();
    const { restore, view } = await openSettings("profilestack_failed.db", signOut);
    await closeDatabase();
    fireEvent.press(view.getByText("Erase and sign out"));
    expect(await view.findByText(/Nothing was erased/)).toBeTruthy();
    expect(signOut).not.toHaveBeenCalled();
    restore();
  });
});

describe("ProfileStack — writing to us", () => {
  const variable = "EXPO_PUBLIC_SOLACE_SUPPORT_EMAIL";
  afterEach(async () => {
    delete process.env[variable];
    await closeDatabase();
  });

  it("is offered only when there is an address", async () => {
    const view = await renderWithRepos(<ProfileStack />, { databaseName: "no_support.db" });
    await view.findByTestId("profile-name");
    expect(view.queryByTestId("row-write-to-us")).toBeNull();
  });

  it("shows the address, and opens a mail that says which version it is", async () => {
    process.env[variable] = "help@example.com";
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const view = await renderWithRepos(<ProfileStack />, { databaseName: "support.db" });
    fireEvent.press(await view.findByTestId("row-write-to-us"));
    expect(view.getByTestId("support-address").props.children).toBe("help@example.com");
    fireEvent.press(view.getByText("Open my mail"));
    expect(open).toHaveBeenCalledWith(expect.stringMatching(/^mailto:help@example\.com\?subject=.*2\.1\.0/));
  });
});
