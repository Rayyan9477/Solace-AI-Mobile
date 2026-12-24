/** The desktop layout: rail, side-by-side chat, dialogs, and the way back. */
import React from "react";
import { getStateFromPath } from "@react-navigation/native";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";
import { documentTitle } from "../documentTitle";
import { linking } from "../linking";
import { RootNavigator } from "../RootNavigator";

// The shared setup stubs `useNavigation`; here pressing has to go somewhere.
jest.mock("@react-navigation/native", () =>
  jest.requireActual("@react-navigation/native"),
);

let mockWidth = 0;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ fontScale: 1, height: 900, scale: 1, width: mockWidth }),
}));
const setWindow = (width: number): void => {
  mockWidth = width;
};

const renderApp = () =>
  renderWithRepos(<RootNavigator isAuthenticated hasConsented hasCompletedOnboarding />);

afterEach(async () => {
  await closeDatabase();
});

it("has a rail with crisis support on a wide window", async () => {
  setWindow(1440);
  const { findByTestId, getByTestId, queryByTestId } = await renderApp();
  fireEvent.press(await findByTestId("rail-support"));
  // Screen readers are kept inside the dialog, so the backdrop is hidden to them.
  const hidden = { includeHiddenElements: true };
  await findByTestId("crisis-support-screen");
  fireEvent.press(getByTestId("dialog-backdrop", hidden));
  await waitFor(() =>
    expect(queryByTestId("crisis-support-screen", hidden) === null).toBe(true),
  );
});

it("has no rail and no dialog frame on a phone", async () => {
  setWindow(390);
  const { findByTestId, queryByTestId } = await renderApp();
  fireEvent.press(await findByTestId("shortcut-support"));
  await findByTestId("dialog-content");
  expect(queryByTestId("navigation-rail") === null).toBe(true);
  expect(queryByTestId("dialog-backdrop") === null).toBe(true);
});

it("shows conversations beside the open one", async () => {
  setWindow(1440);
  const { findByTestId } = await renderApp();
  fireEvent.press(await findByTestId("rail-chat"));
  expect(await findByTestId("chat-split")).toBeTruthy();
});

it("leaves the app underneath a link to a dialog, and a section under an inner screen", () => {
  const sleep = getStateFromPath("sleep/log", linking.config);
  expect(sleep?.routes.map((route) => route.name)).toEqual(["MainFlow", "SleepModal"]);
  const tabs = getStateFromPath("mood/calendar", linking.config)?.routes[0]?.state;
  const inner = tabs?.routes[0]?.state;
  expect(inner?.routes.map((route) => route.name)).toEqual(["MoodDashboard", "MoodCalendar"]);
});

it("keeps what people write out of the browser's tab titles", () => {
  expect(documentTitle("JournalEntryDetail")).toBe("Journal entry · Solace");
  expect(documentTitle("SomethingNew")).toBe("Solace");
});
