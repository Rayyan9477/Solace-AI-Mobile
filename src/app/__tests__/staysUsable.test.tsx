/** When something is missing or broken, people can still go on, and get help. */
import React from "react";
import { Linking, Text } from "react-native";
import { NavigationContainer, getStateFromPath } from "@react-navigation/native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";

import { AppNotices } from "../AppNotices";
import { useAuth } from "../AuthContext";
import { CrashBoundary } from "../CrashScreen";
import { linking } from "../navigation/linking";
import { RootNavigator } from "../navigation/RootNavigator";
import { RepositoryProvider, useRepositories } from "../providers/RepositoryProvider";
import * as database from "../../shared/data/db";
import { watchOnline } from "../../shared/platform/isOnline";

jest.mock("@react-navigation/native", () => jest.requireActual("@react-navigation/native"));
jest.mock("../../shared/platform/isOnline", () => ({
  watchOnline: jest.fn(() => () => undefined),
}));
jest.mock("../../shared/data/db", () => ({
  __esModule: true,
  ...jest.requireActual("../../shared/data/db"),
}));

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(async () => {
  jest.restoreAllMocks();
  (watchOnline as jest.Mock).mockImplementation(() => () => undefined);
  await database.closeDatabase();
});

describe("a page that breaks", () => {
  it("offers a person to call, and recovers when tried again", () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    let isBroken = true;
    const Page = (): React.ReactElement => {
      if (isBroken) throw new Error("broken");
      return <Text>works</Text>;
    };
    const view = render(
      <CrashBoundary>
        <Page />
      </CrashBoundary>,
    );
    fireEvent.press(view.getByTestId("crash-help-call"));
    expect(openURL).toHaveBeenCalledWith("tel:988");
    isBroken = false;
    fireEvent.press(view.getByTestId("crash-retry"));
    expect(view.getByText("works")).toBeTruthy();
  });

  it("leaves what is beside it alone", () => {
    const Broken = (): React.ReactElement => {
      throw new Error("broken");
    };
    const view = render(
      <>
        <CrashBoundary>
          <Broken />
        </CrashBoundary>
        <CrashBoundary>
          <Text>other tab</Text>
        </CrashBoundary>
      </>,
    );
    expect(view.getByText("other tab")).toBeTruthy();
    expect(view.getByTestId("crash-screen")).toBeTruthy();
  });
});

describe("an address nobody knows", () => {
  const open = (path: string, isAuthenticated = true) =>
    render(
      <NavigationContainer initialState={getStateFromPath(path, linking.config as never)}>
        <RootNavigator
          isAuthenticated={isAuthenticated}
          hasConsented={isAuthenticated}
          hasCompletedOnboarding={isAuthenticated}
        />
      </NavigationContainer>,
    );

  it.each([true, false])("leads home and to crisis support (signed in: %s)", async (signedIn) => {
    const view = open("/no/such/page", signedIn);
    fireEvent.press(view.getByTestId("crisis-support-link"));
    await waitFor(() => expect(view.getByTestId("call-988-button")).toBeTruthy());
    view.unmount();
    const again = open("/no/such/page", signedIn);
    fireEvent.press(again.getByTestId("not-found-home-button"));
    await waitFor(() => expect(again.queryByTestId("not-found-home-button")).toBeNull());
  });

  it.each([
    "/", "/home", "/mood", "/mood/log", "/chat", "/chat/abc", "/chat/cbt", "/journal/new",
    "/profile/account", "/profile/goals", "/sleep", "/mindful/breathing", "/search",
    "/crisis", "/crisis/contact", "/verify-email?token=a", "/reset-password?token=a",
    "/auth/signup", "/onboarding/goals",
  ])("is not %s", (path) => {
    expect(JSON.stringify(getStateFromPath(path, linking.config as never))).not.toContain("NotFound");
  });
});

it("does not hang on a link made to be unreadable", () => {
  const nasty = `/crisis?x=${"%FF%FE".repeat(5000)}%`;
  const start = Date.now();
  expect(linking.getStateFromPath?.(nasty, linking.config as never)).toBeUndefined();
  expect(Date.now() - start).toBeLessThan(200);
  expect(linking.getStateFromPath?.("/reset-password?token=a%2Bb", linking.config as never)).toBeDefined();
});

describe("the bar on top", () => {
  const auth = useAuth as jest.Mock;
  const base = auth();
  afterEach(() => auth.mockReturnValue(base));

  it("comes and goes with the connection, and says what is true", () => {
    let report: (isOnline: boolean) => void = () => undefined;
    (watchOnline as jest.Mock).mockImplementation((listener) => {
      report = listener;
      return () => undefined;
    });
    auth.mockReturnValue({ ...base, isAuthenticated: true, mode: "remote" });
    const view = render(<AppNotices />);
    expect(view.queryByTestId("offline-notice")).toBeNull();
    act(() => report(false));
    expect(view.getByText(/Conversations need a connection/)).toBeTruthy();
    act(() => report(true));
    expect(view.queryByTestId("offline-notice")).toBeNull();

    // The demo's conversations never leave the device.
    auth.mockReturnValue({ ...base, mode: "demo" });
    act(() => report(false));
    expect(view.queryByText(/need/)).toBeNull();
    expect(view.getByTestId("offline-notice")).toBeTruthy();
  });

  it("says when nothing can be saved, until trying again works", async () => {
    jest.spyOn(database, "openDatabase").mockRejectedValueOnce(new Error("denied"));
    const Ready = (): React.ReactElement => (
      <Text>{useRepositories().isReady ? "ready" : "not ready"}</Text>
    );
    const view = render(
      <RepositoryProvider databaseName="stays_usable.db">
        <AppNotices />
        <Ready />
      </RepositoryProvider>,
    );
    await waitFor(() => expect(view.getByTestId("storage-notice")).toBeTruthy());
    fireEvent.press(view.getByTestId("storage-notice-action"));
    await waitFor(() => expect(view.getByText("ready")).toBeTruthy());
    expect(view.queryByTestId("storage-notice")).toBeNull();
  });
});
