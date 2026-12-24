/**
 * The PIN of the app lock.
 *
 * @description Keeps someone who picks up the device out of the app. It is not
 *   encryption: whoever can read the browser's or phone's files does not need
 *   the PIN. The page where it is set up says so.
 */
import * as Crypto from "expo-crypto";

import { generateId } from "../data/ids";

export const PIN_MIN = 4;
export const PIN_MAX = 8;
export const isPin = (value: string): boolean =>
  new RegExp(`^[0-9]{${PIN_MIN},${PIN_MAX}}$`).test(value);

export interface SavedLock {
  readonly salt: string;
  readonly hash: string;
  readonly useBiometrics: boolean;
}

async function digest(pin: string, salt: string): Promise<string> {
  const hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`,
  );
  // Two empty answers would be equal, and any PIN would open the app.
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error("No SHA-256 on this device");
  return hash;
}

export async function createLock(pin: string): Promise<SavedLock> {
  const salt = generateId();
  return { hash: await digest(pin, salt), salt, useBiometrics: false };
}

export const isRightPin = async (pin: string, { hash, salt }: SavedLock): Promise<boolean> =>
  (await digest(pin, salt)) === hash;

/** Wrong tries so far, and when the next one counts. */
export interface Attempts {
  readonly count: number;
  readonly notBefore: number;
}

export const NO_ATTEMPTS: Attempts = { count: 0, notBefore: 0 };

const FREE_TRIES = 5;
const FIRST_WAIT_MS = 30_000;
const LONGEST_WAIT_MS = 60 * 60 * 1000;

export function afterWrongPin({ count }: Attempts, now: number): Attempts {
  const wrong = count + 1;
  const wait =
    wrong < FREE_TRIES
      ? 0
      : Math.min(FIRST_WAIT_MS * 2 ** (wrong - FREE_TRIES), LONGEST_WAIT_MS);
  return { count: wrong, notBefore: now + wait };
}

/** Never longer than the longest wait, even if the clock was set back since. */
export const waitLeft = ({ notBefore }: Attempts, now: number): number =>
  Math.min(Math.max(0, notBefore - now), LONGEST_WAIT_MS);
