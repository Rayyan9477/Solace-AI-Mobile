import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

import { secureStorage } from "./tokenStorage";

let keychain: Record<string, string>;
jest.mock("expo-secure-store", () => ({
  deleteItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
}));

beforeEach(async () => {
  keychain = {};
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async (key) => keychain[key] ?? null);
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (key, value) => {
    keychain[key] = value;
  });
  jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async (key) => {
    delete keychain[key];
  });
  await AsyncStorage.clear();
});

it("keeps someone signed in from one start to the next", async () => {
  expect(await secureStorage.read()).toBeNull();
  await secureStorage.write("session");
  expect(await secureStorage.read()).toBe("session");
});

it("starts signed out after the app was deleted and installed again", async () => {
  await secureStorage.read();
  await secureStorage.write("session");
  // The Keychain of an iPhone stays, everything else goes.
  await AsyncStorage.clear();
  expect(await secureStorage.read()).toBeNull();
  expect(keychain).toEqual({});
});

it("signs nobody out because the marker cannot be read", async () => {
  keychain["solace.session"] = "session";
  const broken = jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("disk"));
  expect(await secureStorage.read()).toBe("session");
  broken.mockRestore();
});
