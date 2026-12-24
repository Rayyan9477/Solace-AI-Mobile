/**
 * CrisisStack adapter tests — the emergency-contact round trip.
 *
 * `EmergencyContactScreen` wrote the user's trusted person to the
 * `emergencyContact` settings key, and nothing anywhere read it back: the key
 * appeared in exactly one file. The form nonetheless promised "one trusted
 * person we can reach if our AI detects you may be in distress".
 *
 * These tests close the loop end to end — saved on one screen, offered on the
 * crisis screen — which is what makes the form's revised copy ("one tap away
 * on the crisis screen") a true statement rather than a second false one.
 */

import React from "react";
import { Linking, Platform, Text } from "react-native";
import { fireEvent, render, waitFor, within } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { CrisisStack } from "./CrisisStack";
import { useAuth } from "@/app/AuthContext";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

const CONTACT = {
  name: "Sam Okonkwo",
  relationship: "Sibling",
  phone: "555-0143",
};

/** Seed the settings key, then remount so the adapter reads it on mount. */
async function withContact(databaseName: string, value: unknown) {
  const seed = await renderWithRepos(<CrisisStack />, { databaseName });
  await seed.repos.settings.set({
    key: "emergencyContact",
    value: JSON.stringify(value),
  });
  seed.unmount();
  return renderWithRepos(<CrisisStack />, { databaseName });
}

describe("CrisisStack — the saved emergency contact is actually reachable", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  it("offers the contact the user saved", async () => {
    const { getByTestId, getByText } = await withContact(
      "crisis_contact.db",
      CONTACT,
    );

    await waitFor(() => {
      expect(getByTestId("emergency-contact-button")).toBeTruthy();
    });
    expect(getByText("Sam Okonkwo")).toBeTruthy();
  });

  it("offers nothing when the user never saved one", async () => {
    const { getByTestId, queryByTestId } = await renderWithRepos(
      <CrisisStack />,
      { databaseName: "crisis_no_contact.db" },
    );

    await waitFor(() => {
      expect(getByTestId("crisis-support-screen")).toBeTruthy();
    });
    expect(queryByTestId("emergency-contact-button")).toBeNull();
  });

  it("does not offer a contact with no phone number", async () => {
    // Nothing to dial: offering it would be a button that cannot work.
    const { getByTestId, queryByTestId } = await withContact(
      "crisis_contact_nophone.db",
      { name: "Sam Okonkwo", relationship: "Sibling", phone: "  " },
    );

    await waitFor(() => {
      expect(getByTestId("crisis-support-screen")).toBeTruthy();
    });
    expect(queryByTestId("emergency-contact-button")).toBeNull();
  });

  it("survives unusable stored JSON without breaking the crisis screen", async () => {
    // A crisis surface must render even if a settings row is corrupt.
    const seed = await renderWithRepos(<CrisisStack />, {
      databaseName: "crisis_contact_bad.db",
    });
    await seed.repos.settings.set({
      key: "emergencyContact",
      value: "{not json",
    });
    seed.unmount();

    const { getByTestId, queryByTestId } = await renderWithRepos(
      <CrisisStack />,
      { databaseName: "crisis_contact_bad.db" },
    );

    await waitFor(() => {
      expect(getByTestId("crisis-support-screen")).toBeTruthy();
    });
    expect(getByTestId("call-988-button")).toBeTruthy();
    expect(queryByTestId("emergency-contact-button")).toBeNull();
  });

  it("still leads with 988 when a personal contact exists", async () => {
    const { getByTestId } = await withContact(
      "crisis_contact_988.db",
      CONTACT,
    );

    await waitFor(() => {
      expect(getByTestId("emergency-contact-button")).toBeTruthy();
    });
    expect(getByTestId("resource-988-hero")).toBeTruthy();
    expect(getByTestId("call-988-button")).toBeTruthy();
  });
});

describe("CrisisStack — closing", () => {
  it("returns to the current flow when nothing is left underneath", () => {
    // What remains after a session expires while crisis support is open.
    const Root = createNativeStackNavigator();
    const { getByTestId } = render(
      <NavigationContainer
        initialState={{ index: 0, routes: [{ name: "CrisisModal" }] }}
      >
        <Root.Navigator>
          <Root.Screen name="AuthFlow">
            {() => <Text testID="auth-flow">sign in</Text>}
          </Root.Screen>
          <Root.Screen name="CrisisModal" component={CrisisStack} />
        </Root.Navigator>
      </NavigationContainer>,
    );
    fireEvent.press(getByTestId("close-button"));
    expect(getByTestId("auth-flow")).toBeTruthy();
  });
});

describe("CrisisStack — a device that cannot call", () => {
  const platform = Platform.OS;
  const auth = useAuth as jest.Mock;
  const signedOut = auth();
  beforeEach(() => jest.spyOn(console, "warn").mockImplementation(() => undefined));
  afterEach(async () => {
    Platform.OS = platform;
    auth.mockReturnValue(signedOut);
    jest.restoreAllMocks();
    await closeDatabase();
  });

  it("shows the number where the phone app would not open", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("no handler"));
    const view = await renderWithRepos(<CrisisStack />, { databaseName: "crisis_dial.db" });
    expect(view.queryByTestId("number-to-dial")).toBeNull();
    fireEvent.press(view.getByTestId("call-988-button"));
    await waitFor(() => expect(view.getByTestId("number-to-dial")).toBeTruthy());
    fireEvent.press(view.getByTestId("text-line-button"));
    await waitFor(() =>
      expect(within(view.getByTestId("number-to-dial")).getByText("741741")).toBeTruthy(),
    );
  });

  it("shows it at once in a browser, which never says whether a call started", async () => {
    Platform.OS = "web";
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const view = await renderWithRepos(<CrisisStack />, { databaseName: "crisis_web.db" });
    fireEvent.press(view.getByTestId("call-988-button"));
    expect(openURL).toHaveBeenCalledWith("tel:988");
    expect(view.getByTestId("number-to-dial")).toBeTruthy();
    fireEvent.press(view.getByTestId("chat-988-button"));
    expect(openURL).toHaveBeenLastCalledWith("https://988lifeline.org/chat/");
  });

  it("offers a conversation and a contact only where there is one's own account", async () => {
    auth.mockReturnValue({ ...signedOut, isAuthenticated: false });
    const out = await renderWithRepos(<CrisisStack />, { databaseName: "crisis_out.db" });
    expect(out.queryByTestId("start-chat-button")).toBeNull();
    expect(out.queryByTestId("edit-emergency-contact")).toBeNull();
    expect(out.getByTestId("call-988-button")).toBeTruthy();
    out.unmount();

    auth.mockReturnValue({ ...signedOut, isAuthenticated: true });
    const signedIn = await renderWithRepos(<CrisisStack />, { databaseName: "crisis_in.db" });
    fireEvent.press(signedIn.getByText("Add someone you trust to this page"));
    await waitFor(() =>
      expect(signedIn.getByTestId("emergency-contact-screen")).toBeTruthy(),
    );
  });
});
