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
import { Text } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { CrisisStack } from "./CrisisStack";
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
