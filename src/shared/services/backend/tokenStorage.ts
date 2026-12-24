/**
 * Where the signed-in session is kept: the Keychain or Keystore on phones, and
 * see `webTokenStorage` for browsers.
 *
 * @module shared/services/backend
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { createWebTokenStorage } from "./webTokenStorage";

export interface TokenStorage {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
  /** `everywhere`: this person's other tabs too, even if they hold newer tokens. */
  clear(everywhere?: boolean): Promise<void>;
  /** From the next write on: beyond this tab, or not. Phones always do. */
  keep?(keep: boolean): void;
  /**
   * Another tab replaced the session held here, or ended it (null).
   * The listener answers whether the new one is still this person's.
   */
  onReplaced?(listener: (value: string | null) => boolean): void;
  /** Runs while no other tab does the same, with the newest session loaded. */
  exclusively?<T>(work: () => Promise<T>): Promise<T>;
}

const KEY = "solace.session";

/** Deleted together with the app, which an iPhone's Keychain is not. */
const INSTALLED = "@solace/installed";

/**
 * Whoever deletes the app expects to be signed out. Without this, the next one
 * to install it on that iPhone would open the account of the last.
 */
async function forgetFromBefore(): Promise<void> {
  let isInstalled: string | null;
  try {
    isInstalled = await AsyncStorage.getItem(INSTALLED);
  } catch {
    return; // Not known, and nobody is signed out for that.
  }
  if (isInstalled) return;
  await SecureStore.deleteItemAsync(KEY);
  await AsyncStorage.setItem(INSTALLED, "1");
}

export const secureStorage: TokenStorage = {
  read: async () => {
    await forgetFromBefore();
    return SecureStore.getItemAsync(KEY);
  },
  write: (value) =>
    SecureStore.setItemAsync(KEY, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  clear: () => SecureStore.deleteItemAsync(KEY),
};

export function createTokenStorage(): TokenStorage {
  return Platform.OS === "web" ? createWebTokenStorage() : secureStorage;
}
