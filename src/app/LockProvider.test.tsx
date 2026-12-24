import React from "react";
import { AppState, Text, type AppStateStatus } from "react-native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";

import { closeDatabase } from "../shared/data/db";
import * as SettingsModule from "../shared/data/repositories/SettingsRepository";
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

const App = ({ name }: { name: string | null }): React.ReactElement => (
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
  const user = { displayName: "A", email: "a@example.com", id: "a" };
  auth.mockReturnValue({ ...auth(), user });
  const view = await mountLocked("lock_signin.db", { mode: "remote" });
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  await repos.mood.create({ level: 4 });
  fireEvent.press(view.getByTestId("forgot-pin-button"));
  await act(async () => fireEvent.press(view.getByTestId("forgot-pin-confirm")));
  expect(signOut).toHaveBeenCalledTimes(1);

  // The page is loaded again, someone else is here for a while, then in again with the password.
  auth.mockReturnValue({ ...auth(), isAuthenticated: false, user: null });
  view.rerender(<App name={null} />);
  const other = { ...user, id: "b" };
  auth.mockReturnValue({ ...auth(), hasFreshPassword: true, isAuthenticated: true, user: other });
  view.rerender(<App name="other.db" />);
  await waitFor(() => expect(repos.isReady).toBe(true));
  await act(async () => undefined);
  auth.mockReturnValue({ ...auth(), user });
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

it("demo: is gone after erasing, without a reload", async () => {
  const view = await mountLocked("lock_gone.db");
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  fireEvent.press(view.getByTestId("forgot-pin-button"));
  await act(async () => fireEvent.press(view.getByTestId("forgot-pin-confirm")));
  auth.mockReturnValue({ ...auth(), isAuthenticated: false });
  view.rerender(<App name="lock_gone.db" />);
  auth.mockReturnValue({ ...auth(), isAuthenticated: true });
  view.rerender(<App name="lock_gone.db" />);
  await waitFor(() => expect(isHidden(view)).toBe(false));
  await act(async () => undefined);
  expect(lock.isOn).toBe(false);
});

it("opens with the right PIN on a full device, and still counts wrong ones", async () => {
  const view = await mountLocked("lock_full.db");
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  const set = jest.spyOn(repos.settings, "set").mockRejectedValue(new Error("full"));
  for (let wrong = 0; wrong < 5; wrong += 1) await enter(view, "1111");
  await enter(view, "2468");
  expect(isHidden(view)).toBe(true);
  expect(view.getByText(/try again in 30 seconds/)).toBeTruthy();
  jest.spyOn(Date, "now").mockReturnValue(Date.now() + 31_000);
  await enter(view, "2468");
  expect(isHidden(view)).toBe(false);
  set.mockRestore();
});

it("hides the app until the lock can be asked for, and offers help", async () => {
  const view = await mountLocked("lock_slow.db");
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  // As after a reload: the storage is still opening.
  view.unmount();
  const again = render(<App name={null} />);
  await waitFor(() => expect(again.getByTestId("lock-wait-screen")).toBeTruthy());
  expect(isHidden(again)).toBe(true);
  fireEvent.press(again.getByTestId("crisis-support-link"));
  expect(again.getByTestId("call-988-button")).toBeTruthy();
});

describe("with another tab open", () => {
  const channels: { onmessage: ((event: object) => void) | null }[] = [];
  const original = globalThis.BroadcastChannel;
  beforeEach(() => {
    channels.length = 0;
    globalThis.BroadcastChannel = class {
      onmessage: ((event: object) => void) | null = null;
      constructor() {
        channels.push(this);
      }
      close = () => undefined;
      postMessage = (data: unknown) =>
        channels.filter((other) => other !== this).forEach((other) => other.onmessage?.({ data }));
    } as never;
  });
  afterEach(() => {
    globalThis.BroadcastChannel = original;
  });
  const fromElsewhere = (type: string, who = "device") =>
    act(async () => channels.at(-1)!.onmessage!({ data: { type, who } }));

  it("locks here too when it is locked there, but not for someone else", async () => {
    const view = await mount("lock_tabs.db");
    await act(async () => lock.turnOn("2468"));
    await fromElsewhere("lockNow", "someone-else");
    expect(isHidden(view)).toBe(false);
    await fromElsewhere("lockNow");
    expect(isHidden(view)).toBe(true);
  });

  it("asks when nobody has looked at this tab since", async () => {
    const view = await mount("lock_hidden.db");
    const { currentState } = AppState;
    AppState.currentState = "background";
    await repos.settings.set({ key: LOCK_KEY, value: JSON.stringify(await createLock("2468")) });
    await fromElsewhere("changed");
    await waitFor(() => expect(lock.isOn).toBe(true));
    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now + LOCK_AFTER_MS + 1000);
    act(() => changeState("active"));
    expect(isHidden(view)).toBe(true);
    AppState.currentState = currentState;
  });

  it("hears that the lock was switched on, without asking at once", async () => {
    const view = await mount("lock_heard.db");
    await repos.settings.set({ key: LOCK_KEY, value: JSON.stringify(await createLock("2468")) });
    expect(lock.isOn).toBe(false);
    await fromElsewhere("changed");
    await waitFor(() => expect(lock.isOn).toBe(true));
    expect(isHidden(view)).toBe(false);
  });
});

it("opens with the account's password when the storage is broken", async () => {
  const view = await mountLocked("lock_broken.db", { mode: "remote" });
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  view.unmount();
  const again = render(<App name={null} />);
  await waitFor(() => expect(again.getByTestId("lock-wait-screen")).toBeTruthy());
  auth.mockReturnValue({ ...auth(), hasFreshPassword: true });
  again.rerender(<App name={null} />);
  expect(isHidden(again)).toBe(false);
});

it("stays locked when the lock cannot be read", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  const view = await mountLocked("lock_unread.db");
  await waitFor(() => expect(view.getByTestId("lock-screen")).toBeTruthy());
  view.unmount();
  const read = jest.spyOn(SettingsModule, "createSqliteSettingsRepository").mockReturnValue({
    getAll: jest.fn(),
    getValue: jest.fn().mockRejectedValue(new Error("gone")),
    set: jest.fn(),
  } as never);
  const again = await mount("lock_unread.db");
  await waitFor(() => expect(again.getByText("Your PIN can't be checked")).toBeTruthy());
  expect(isHidden(again)).toBe(true);
  read.mockRestore();
});
