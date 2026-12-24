import React from "react";
import { AppState, Text, type AppStateStatus } from "react-native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";

import { closeDatabase } from "../shared/data/db";
import { createLock } from "../shared/lock/pin";
import { useAuth } from "./AuthContext";
import { LOCK_AFTER_MS, LOCK_KEY, LockProvider, useLock } from "./LockProvider";
import { RepositoryProvider, useRepositories, type Repositories } from "./providers/RepositoryProvider";

const auth = useAuth as jest.Mock;
const base = auth();
let changeState: (state: AppStateStatus) => void;
let repos: Repositories;
let lock: ReturnType<typeof useLock>;
let signOut: jest.Mock;

function Inside(): React.ReactElement {
  repos = useRepositories();
  lock = useLock();
  return <Text>my journal</Text>;
}

beforeEach(() => {
  signOut = jest.fn();
  auth.mockReturnValue({ ...base, hasFreshPassword: false, isAuthenticated: true, mode: "demo", signOut });
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    changeState = listener as never;
    return { remove: jest.fn() } as never;
  });
});
afterEach(async () => {
  jest.restoreAllMocks();
  auth.mockReturnValue(base);
  await closeDatabase();
});

const App = ({ name }: { name: string }): React.ReactElement => (
  <RepositoryProvider databaseName={name}>
    <LockProvider>
      <Inside />
    </LockProvider>
  </RepositoryProvider>
);
const mount = async (name: string) => {
  const view = render(<App name={name} />);
  await waitFor(() => expect(repos.isReady).toBe(true));
  return view;
};
/** Mounted again over the same storage, as after a reload. */
const mountLocked = async (name: string, over: object = {}) => {
  const first = await mount(name);
  await act(async () => lock.turnOn("2468"));
  first.unmount();
  auth.mockReturnValue({ ...auth(), ...over });
  return mount(name);
};
const enter = async (view: ReturnType<typeof render>, pin: string) => {
  fireEvent.changeText(view.getByTestId("pin-input"), pin);
  await act(async () => fireEvent.press(view.getByTestId("unlock-button")));
};
const isHidden = (view: ReturnType<typeof render>) => view.queryByText("my journal") === null;

it("is not there until someone switches it on", async () => {
  const view = await mount("lock_off.db");
  await waitFor(() => expect(isHidden(view)).toBe(false));
  expect(lock.isOn).toBe(false);
});

it("asks on start, hides everything, and opens with the PIN only", async () => {
  const view = await mountLocked("lock_start.db");
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  expect(isHidden(view)).toBe(true);
  await enter(view, "1111");
  expect(view.getByText(/isn't it/)).toBeTruthy();
  expect(isHidden(view)).toBe(true);
  await enter(view, "2468");
  await waitFor(() => expect(isHidden(view)).toBe(false));
});

it("makes guessing slow, and starting again does not help", async () => {
  const view = await mountLocked("lock_guess.db");
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  for (let i = 0; i < 5; i += 1) await enter(view, "1111");
  expect(view.getByText(/try again in 30 seconds/)).toBeTruthy();
  view.unmount();
  const again = await mount("lock_guess.db");
  await waitFor(() => expect(again.getByTestId("lock-screen")).toBeTruthy());
  // Even the right one has to wait.
  await enter(again, "2468");
  expect(isHidden(again)).toBe(true);
  jest.spyOn(Date, "now").mockReturnValue(Date.now() + 31_000);
  await enter(again, "2468");
  await waitFor(() => expect(isHidden(again)).toBe(false));
});

it("locks after time away, not after a glance elsewhere, and keeps what was being written", async () => {
  const view = await mount("lock_away.db");
  await act(async () => lock.turnOn("2468"));
  const start = Date.now();
  const now = jest.spyOn(Date, "now");
  now.mockReturnValue(start);
  act(() => changeState("background"));
  // The picture phones show when switching between apps.
  expect(isHidden(view)).toBe(true);
  now.mockReturnValue(start + LOCK_AFTER_MS - 1);
  act(() => changeState("active"));
  expect(isHidden(view)).toBe(false);
  act(() => changeState("background"));
  now.mockReturnValue(start + 3 * LOCK_AFTER_MS);
  act(() => changeState("active"));
  expect(view.getByTestId("lock-screen")).toBeTruthy();
  // Only hidden, not thrown away.
  expect(view.getByText("my journal", { includeHiddenElements: true })).toBeTruthy();
});

it("leads to help without saying whose app it is", async () => {
  const seed = await mount("lock_help.db");
  await repos.settings.set({
    key: "emergencyContact",
    value: JSON.stringify({ name: "Sam Okonkwo", phone: "555-0143", relationship: "Sibling" }),
  });
  await repos.settings.set({ key: LOCK_KEY, value: JSON.stringify(await createLock("2468")) });
  seed.unmount();
  const view = await mount("lock_help.db");
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  fireEvent.press(view.getByTestId("crisis-support-link"));
  expect(view.getByTestId("call-988-button")).toBeTruthy();
  expect(view.queryByText("Sam Okonkwo")).toBeNull();
  fireEvent.press(view.getByTestId("close-button"));
  expect(view.getByTestId("lock-screen")).toBeTruthy();
});

it("demo: a forgotten PIN costs what is saved here, after asking", async () => {
  const view = await mountLocked("lock_erase.db");
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  fireEvent.press(view.getByTestId("forgot-pin-button"));
  expect(view.getByText(/erase everything saved/)).toBeTruthy();
  expect(signOut).not.toHaveBeenCalled();
  await act(async () => fireEvent.press(view.getByTestId("forgot-pin-confirm")));
  expect(signOut).toHaveBeenCalledTimes(1);
  expect(await repos.settings.getValue(LOCK_KEY)).toBeNull();
});

it("with an account: signing in again opens it, erases nothing, and removes the lock", async () => {
  const view = await mountLocked("lock_signin.db", { mode: "remote" });
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  await repos.mood.create({ level: 4 });
  fireEvent.press(view.getByTestId("forgot-pin-button"));
  await act(async () => fireEvent.press(view.getByTestId("forgot-pin-confirm")));
  expect(signOut).toHaveBeenCalledTimes(1);

  // Signed out, then in again with the password. The database is opened anew.
  auth.mockReturnValue({ ...auth(), isAuthenticated: false });
  view.rerender(<App name="other.db" />);
  await waitFor(() => expect(repos.isReady).toBe(true));
  auth.mockReturnValue({ ...auth(), hasFreshPassword: true, isAuthenticated: true });
  view.rerender(<App name="lock_signin.db" />);
  await waitFor(() => expect(isHidden(view)).toBe(false));
  await waitFor(() => expect(lock.isOn).toBe(false));
  expect(await repos.mood.list()).toHaveLength(1);
});

it("can be switched on while the storage is still opening", async () => {
  const view = render(<App name="lock_early.db" />);
  expect(repos.isReady).toBe(false);
  await act(async () => lock.turnOn("2468"));
  await waitFor(() => expect(lock.isOn).toBe(true));
  expect(isHidden(view)).toBe(false);
});

it("needs the PIN to be switched off", async () => {
  await mount("lock_turnoff.db");
  await act(async () => lock.turnOn("2468"));
  await act(async () => expect(await lock.turnOff("1111")).toMatchObject({ ok: false }));
  expect(lock.isOn).toBe(true);
  await act(async () => expect(await lock.turnOff("2468")).toEqual({ ok: true }));
  expect(lock.isOn).toBe(false);
});
