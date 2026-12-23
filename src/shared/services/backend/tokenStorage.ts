/**
 * Where the signed-in session is kept.
 *
 * @description Keychain / Keystore on devices. `expo-secure-store` has no web
 *   implementation, so web uses `sessionStorage`: it survives a reload, ends
 *   with the tab, and is not shared between tabs. That last part matters,
 *   because two tabs refreshing with the same token look like token theft to
 *   the backend, which then revokes every session. Any script on the page can
 *   read it, so web stays a preview target, not a production one.
 *
 * @module shared/services/backend
 */

import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export interface TokenStorage {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
  clear(): Promise<void>;
}

const KEY = "solace.session";

const secureStorage: TokenStorage = {
  read: () => SecureStore.getItemAsync(KEY),
  write: (value) =>
    SecureStore.setItemAsync(KEY, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  clear: () => SecureStore.deleteItemAsync(KEY),
};

const webStorage: TokenStorage = {
  read: async () => globalThis.sessionStorage.getItem(KEY),
  write: async (value) => globalThis.sessionStorage.setItem(KEY, value),
  clear: async () => globalThis.sessionStorage.removeItem(KEY),
};

export function createTokenStorage(): TokenStorage {
  return Platform.OS === "web" ? webStorage : secureStorage;
}
