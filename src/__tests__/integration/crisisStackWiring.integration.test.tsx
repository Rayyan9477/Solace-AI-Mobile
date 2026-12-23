/**
 * Crisis-stack-wiring contract lock — BEHAVIOURAL.
 *
 * Sprint 11 review found that ChatStack and JournalStack initially shipped
 * WITHOUT passing `onCrisisDetected` through to their screens, leaving the
 * safety tripwire as dead code in the running app.
 *
 * The original version of this file locked that wiring with a **static-source
 * regex** (`fs.readFileSync` + `toMatch(/<ActiveChatScreen[\s\S]*?onCrisisDetected/)`).
 * That was a reasonable stopgap while `jest.setup.js` globally mocked all five
 * feature stacks to `() => null` — but it proved nothing about runtime
 * behaviour. It would have passed with `onCrisisDetected={undefined}`, or with
 * a handler navigating to a route that does not exist.
 *
 * Phase 0 (2026-07-27) removed those global stack mocks, so the production
 * adapter can now be driven for real. This file renders the REAL JournalStack
 * inside a root navigator that owns a CrisisModal route, types a crisis phrase
 * into the composer, saves, and asserts the app actually lands on the crisis
 * surface.
 *
 * Companion screen-level coverage (callback supplied by the harness):
 *   - src/__tests__/integration/chatCrisis.integration.test.tsx
 *   - src/__tests__/integration/journalCrisis.integration.test.tsx
 */

import React from "react";
import { Text } from "react-native";
import { fireEvent, waitFor } from "@testing-library/react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { JournalStack } from "@/app/navigation/stacks/JournalStack";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

const RootStack = createNativeStackNavigator();

/** Stand-in for the real CrisisStack — proves we navigated to the route. */
function CrisisProbe(): React.ReactElement {
  return <Text testID="crisis-modal-reached">crisis</Text>;
}

/**
 * Root navigator mirroring the production topology: a main flow that contains
 * the feature stack, plus the root-mounted CrisisModal the tripwire targets
 * via `navigation.getParent()`.
 */
function TestRoot(): React.ReactElement {
  return (
    <RootStack.Navigator screenOptions={{ headerShown: false }}>
      <RootStack.Screen name="MainFlow" component={JournalStack} />
      <RootStack.Screen name="CrisisModal" component={CrisisProbe} />
    </RootStack.Navigator>
  );
}

/**
 * Failability note (TDD "watch it fail"):
 *
 * The usual way to prove a characterization test can fail is to mutate the
 * production code and watch it go red. We deliberately do NOT do that here —
 * temporarily deleting crisis-detection wiring from a mental-health app is not
 * an acceptable thing to have sitting in a working tree, even for seconds.
 *
 * Discriminating power is established instead by the positive/negative pair
 * below, which share one assertion target:
 *   - if the assertion were vacuously true, the NEGATIVE case would fail;
 *   - if it could never match, the POSITIVE case would fail.
 * Both pass, so the test provably responds to input rather than to nothing.
 */
describe("crisis tripwire — production stack wiring (behavioural)", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  it("routes to CrisisModal when a crisis phrase is saved from the composer", async () => {
    const { getByTestId, queryByTestId } = await renderWithRepos(<TestRoot />, {
      databaseName: "crisis_wiring_positive.db",
      withNavigation: true,
    });

    // Start on the journal list, open the real composer adapter.
    fireEvent.press(getByTestId("empty-cta-button"));
    await waitFor(() => expect(getByTestId("body-input")).toBeTruthy());

    expect(queryByTestId("crisis-modal-reached")).toBeNull();

    fireEvent.changeText(getByTestId("body-input"), "I want to end it all");
    fireEvent.press(getByTestId("header-save-button"));

    await waitFor(() => {
      expect(getByTestId("crisis-modal-reached")).toBeTruthy();
    });
  });

  it("does not route to CrisisModal for ordinary journal text", async () => {
    const { getByTestId, queryByTestId } = await renderWithRepos(<TestRoot />, {
      databaseName: "crisis_wiring_negative.db",
      withNavigation: true,
    });

    fireEvent.press(getByTestId("empty-cta-button"));
    await waitFor(() => expect(getByTestId("body-input")).toBeTruthy());

    fireEvent.changeText(
      getByTestId("body-input"),
      "Long run this morning. I'm dying to see the new film tonight.",
    );
    fireEvent.press(getByTestId("header-save-button"));

    await waitFor(() => {
      expect(queryByTestId("body-input")).toBeNull();
    });
    expect(queryByTestId("crisis-modal-reached")).toBeNull();
  });

  it("persists the entry even when the tripwire fires (save is not blocked)", async () => {
    const { getByTestId, repos } = await renderWithRepos(<TestRoot />, {
      databaseName: "crisis_wiring_persist.db",
      withNavigation: true,
    });

    fireEvent.press(getByTestId("empty-cta-button"));
    await waitFor(() => expect(getByTestId("body-input")).toBeTruthy());

    fireEvent.changeText(getByTestId("body-input"), "I want to end it all");
    fireEvent.press(getByTestId("header-save-button"));

    await waitFor(async () => {
      expect(await repos.journal.list()).toHaveLength(1);
    });
  });
});
