/**
 * The signed-in session in a browser.
 *
 * @description By default it ends with the tab. Someone who asks to stay
 *   signed in gets it kept on the device, so that the installed app opens
 *   with their own data, also offline.
 *
 *   Either way several tabs can hold the same session: all of them when it is
 *   kept, and after "Duplicate tab" when it is not. The backend takes a
 *   refresh token used twice for a stolen one and ends every session, so tabs
 *   tell each other about new tokens and only one asks for them at a time.
 *
 * @module shared/services/backend
 */
import { ApiError } from "./http";
import type { TokenStorage } from "./tokenStorage";

const KEY = "solace.session";
/** Until a change here is sure to have reached the other tabs. */
const ARRIVAL_MS = 100;
/** A tab the system put to sleep could otherwise keep the others waiting for good. */
const LONGEST_WAIT_MS = 20_000;

type Area = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type TabMessage =
  /** Whoever holds `previous` now has `next`, or is signed out. */
  | { readonly type: "replaced"; readonly previous: string; readonly next: string | null }
  /** Someone chose to sign out: that is for all their tabs, whatever they hold. */
  | { readonly type: "signedOut"; readonly owner: string }
  /** From a tab that may have been asleep, or a copy that was reopened. */
  | { readonly type: "isThisCurrent"; readonly value: string };

/** Whose session it is, or null when that cannot be told. */
function ownerOf(value: string | null): string | null {
  try {
    const id = (JSON.parse(value ?? "null") as { user?: { id?: unknown } } | null)?.user?.id;
    return typeof id === "string" ? id : null;
  } catch {
    return null;
  }
}

export interface WebEnvironment {
  /** Functions, because a browser may refuse even to look at them. */
  readonly session: () => Area;
  readonly local: () => Area;
  readonly channel?: {
    postMessage(message: TabMessage): void;
    onmessage: ((event: { data: TabMessage }) => void) | null;
  };
  readonly locks?: Pick<LockManager, "request">;
}

function browser(): WebEnvironment {
  return {
    channel:
      typeof BroadcastChannel === "undefined"
        ? undefined
        : (new BroadcastChannel(KEY) as unknown as WebEnvironment["channel"]),
    local: () => globalThis.localStorage,
    locks: globalThis.navigator?.locks,
    session: () => globalThis.sessionStorage,
  };
}

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function createWebTokenStorage(env: WebEnvironment = browser()): TokenStorage {
  /** What this tab holds. Tabs with the same text have the same session. */
  let mine: string | null = null;
  let isKept = false;
  let isStored = false;
  /** Asked the other tabs whether this session is still the newest. */
  let hasAsked = false;
  /** Tokens that must never be used again. */
  const replaced = new Set<string>();
  let onReplaced: (value: string | null) => boolean = () => true;

  /** Another tab replaced or ended the session this one holds. */
  const accept = (next: string | null): void => {
    if (mine !== null) replaced.add(mine);
    const isOurs = onReplaced(next);
    if (!isOurs || next === null) {
      if (!isKept) env.session().removeItem(KEY);
      mine = null;
      return;
    }
    mine = next;
    if (!isKept) env.session().setItem(KEY, next);
  };

  if (env.channel) {
    env.channel.onmessage = ({ data }) => {
      if (data.type === "isThisCurrent") {
        if (!replaced.has(data.value)) return;
        env.channel?.postMessage({ next: mine, previous: data.value, type: "replaced" });
      } else if (mine === null) {
        return;
      } else if (data.type === "signedOut") {
        if (ownerOf(mine) === data.owner) accept(null);
      } else if (data.previous === mine) {
        accept(data.next);
      }
    };
  }

  /** Another tab's copy may be a newer one, whose message was missed. */
  const catchUp = async (): Promise<void> => {
    if (mine === null) return;
    if (isKept) {
      const now = env.local().getItem(KEY);
      // An older one is still there when writing the newer one failed.
      if (isStored && now !== mine && !replaced.has(now ?? "")) accept(now);
    } else if (!hasAsked) {
      hasAsked = true;
      env.channel?.postMessage({ type: "isThisCurrent", value: mine });
      await wait(ARRIVAL_MS);
    }
  };
  /** It may be someone else's by now, who signed in on another tab. */
  const removeKept = (previous: string | null): void => {
    if (previous !== null && env.local().getItem(KEY) === previous) env.local().removeItem(KEY);
  };

  return {
    async read() {
      const own = env.session().getItem(KEY);
      mine = own ?? env.local().getItem(KEY);
      isKept = own === null && mine !== null;
      isStored = mine !== null;
      hasAsked = false;
      return mine;
    },

    async write(value) {
      const previous = mine;
      mine = value;
      isStored = false;
      // New from the server, so there is nothing newer to ask for.
      hasAsked = true;
      if (previous !== null && previous !== value) {
        replaced.add(previous);
        env.channel?.postMessage({ next: value, previous, type: "replaced" });
      }
      // Replaced in one step: other tabs would take a gap for a sign-out.
      if (isKept) {
        env.local().setItem(KEY, value);
        env.session().removeItem(KEY);
      } else {
        env.session().setItem(KEY, value);
        removeKept(previous);
      }
      isStored = true;
    },

    async clear(everywhere = false) {
      const previous = mine;
      const owner = ownerOf(previous);
      mine = null;
      if (previous !== null) {
        replaced.add(previous);
        env.channel?.postMessage({ next: null, previous, type: "replaced" });
      }
      env.session().removeItem(KEY);
      removeKept(previous);
      if (!everywhere || owner === null) return;
      // Another tab may have newer tokens that this one has not heard of yet.
      if (ownerOf(env.local().getItem(KEY)) === owner) env.local().removeItem(KEY);
      env.channel?.postMessage({ owner, type: "signedOut" });
    },

    keep(keep) {
      isKept = keep;
    },

    onReplaced(listener) {
      onReplaced = listener;
    },

    exclusively(work) {
      const { locks } = env;
      if (!locks) return work();
      return new Promise((resolve, reject) => {
        locks
          .request(KEY, { signal: AbortSignal.timeout?.(LONGEST_WAIT_MS) }, async () => {
            await catchUp();
            const before = mine;
            try {
              resolve(await work());
            } catch (error) {
              reject(error instanceof Error ? error : new Error(String(error)));
            }
            // The next tab must not start before it can know about this.
            if (mine !== before) await wait(ARRIVAL_MS);
          })
          // Never without the lock: two tabs refreshing at once ends the session.
          .catch(() => reject(new ApiError("timeout")));
      });
    },
  };
}
