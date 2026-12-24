import { logSilentFailure } from "../utils/logSilentFailure";

let hasAsked = false;

/**
 * Asks the browser not to clear what is saved here when it runs out of room
 * or the site was not opened for a while. Called after something was saved,
 * because some browsers ask the person, who then knows what it is about.
 */
export function keepStorage(): void {
  const storage = globalThis.navigator?.storage;
  if (hasAsked || !storage?.persist) return;
  hasAsked = true;
  storage.persist().catch((error: unknown) => logSilentFailure("storage.persist", error));
}
