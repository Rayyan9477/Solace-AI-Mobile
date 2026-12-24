/** The lock on a phone that can read a finger or a face. */
import React from "react";
import { Text } from "react-native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import * as LocalAuthentication from "expo-local-authentication";

import { closeDatabase } from "../shared/data/db";
import { useAuth } from "./AuthContext";
import { LockProvider, useLock } from "./LockProvider";
import { RepositoryProvider, useRepositories, type Repositories } from "./providers/RepositoryProvider";

jest.mock("expo-local-authentication", () => ({
  authenticateAsync: jest.fn(),
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
}));

const phone = LocalAuthentication as jest.Mocked<typeof LocalAuthentication>;
const auth = useAuth as jest.Mock;
const base = auth();
let repos: Repositories;
let lock: ReturnType<typeof useLock>;

function Inside(): React.ReactElement {
  repos = useRepositories();
  lock = useLock();
  return <Text>my journal</Text>;
}

beforeEach(() => {
  auth.mockReturnValue({ ...base, hasFreshPassword: false, isAuthenticated: true, mode: "demo" });
  phone.hasHardwareAsync.mockResolvedValue(true);
  phone.isEnrolledAsync.mockResolvedValue(true);
  phone.authenticateAsync.mockReset().mockResolvedValue({ success: true });
});
afterEach(async () => {
  auth.mockReturnValue(base);
  await closeDatabase();
});

const mount = async (name: string) => {
  const view = render(
    <RepositoryProvider databaseName={name}>
      <LockProvider>
        <Inside />
      </LockProvider>
    </RepositoryProvider>,
  );
  await waitFor(() => expect(repos.isReady).toBe(true));
  return view;
};
/** Switched on, then opened again as after a restart. */
const restart = async (name: string, useFinger: boolean) => {
  const first = await mount(name);
  await act(async () => lock.turnOn("2468"));
  await act(async () => lock.setUseBiometrics(useFinger));
  first.unmount();
  const view = await mount(name);
  await waitFor(() => expect(lock.isOn).toBe(true));
  await act(async () => undefined);
  return view;
};
const isHidden = (view: ReturnType<typeof render>) => view.queryByText("my journal") === null;

it("asks for the finger at once, and opens for the right one", async () => {
  const view = await restart("finger_right.db", true);
  await waitFor(() => expect(isHidden(view)).toBe(false));
  expect(phone.authenticateAsync).toHaveBeenCalledTimes(1);
});

it("stays shut when it is not recognised, can ask again, and still takes the PIN", async () => {
  phone.authenticateAsync.mockResolvedValue({ error: "user_cancel", success: false });
  const view = await restart("finger_wrong.db", true);
  await waitFor(() => expect(view.getByTestId("biometrics-button")).toBeTruthy());
  expect(isHidden(view)).toBe(true);
  await act(async () => fireEvent.press(view.getByTestId("biometrics-button")));
  expect(phone.authenticateAsync).toHaveBeenCalledTimes(2);
  expect(isHidden(view)).toBe(true);
  fireEvent.changeText(view.getByTestId("pin-input"), "2468");
  await act(async () => fireEvent.press(view.getByTestId("unlock-button")));
  await waitFor(() => expect(isHidden(view)).toBe(false));
});

it("stays shut when the reader fails", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  phone.authenticateAsync.mockRejectedValue(new Error("reader broke"));
  const view = await restart("finger_broken.db", true);
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  expect(isHidden(view)).toBe(true);
});

it("does not offer what was not switched on", async () => {
  const view = await restart("finger_off.db", false);
  expect(view.getByTestId("lock-screen")).toBeTruthy();
  expect(view.queryByTestId("biometrics-button")).toBeNull();
  expect(phone.authenticateAsync).not.toHaveBeenCalled();
});

it("does not offer it once no finger is saved on the phone any more", async () => {
  phone.isEnrolledAsync.mockResolvedValue(false);
  const view = await restart("finger_gone.db", true);
  expect(view.getByTestId("lock-screen")).toBeTruthy();
  expect(view.queryByTestId("biometrics-button")).toBeNull();
  expect(phone.authenticateAsync).not.toHaveBeenCalled();
});
