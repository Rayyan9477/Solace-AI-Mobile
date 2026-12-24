/** "Erase and sign out" leaves nothing of the lock behind, in the database or beside it. */
import React from "react";
import { Text } from "react-native";
import { act, render, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { closeDatabase } from "../shared/data/db";
import { useAuth } from "./AuthContext";
import { LockProvider, useLock } from "./LockProvider";
import { useEraseDevice } from "./navigation/stacks/DataSettings";
import { RepositoryProvider, useRepositories, type Repositories } from "./providers/RepositoryProvider";

const auth = useAuth as jest.Mock;
const base = auth();
let repos: Repositories;
let lock: ReturnType<typeof useLock>;
let erase: () => Promise<void>;

function Inside(): React.ReactElement {
  repos = useRepositories();
  lock = useLock();
  erase = useEraseDevice();
  return <Text>my journal</Text>;
}

afterEach(async () => {
  auth.mockReturnValue(base);
  await closeDatabase();
});

const App = (): React.ReactElement => (
  <RepositoryProvider databaseName="erase_device.db">
    <LockProvider>
      <Inside />
    </LockProvider>
  </RepositoryProvider>
);

it("erases what was written, the PIN, and the note that there was one", async () => {
  await AsyncStorage.clear();
  const signOut = jest.fn();
  const signedIn = { ...base, isAuthenticated: true, mode: "demo", signOut };
  auth.mockReturnValue(signedIn);
  const view = render(<App />);
  await waitFor(() => expect(repos.isReady).toBe(true));
  signOut.mockImplementation(() => auth.mockReturnValue({ ...signedIn, isAuthenticated: false }));
  await act(async () => lock.turnOn("2468"));
  await repos.journal.create({ body: "Something private." });
  const lockKeys = async () =>
    (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith("@solace/lock"));
  expect(await lockKeys()).toEqual(["@solace/lock_on/device"]);

  await act(async () => erase());
  view.rerender(<App />);
  await act(async () => undefined);

  expect(signOut).toHaveBeenCalled();
  expect(await repos.journal.list()).toEqual([]);
  expect(await repos.settings.getValue("lock")).toBeNull();
  expect(await lockKeys()).toEqual([]);
});
