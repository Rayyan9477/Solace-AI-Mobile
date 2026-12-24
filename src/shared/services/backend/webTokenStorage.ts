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
import type { TokenStorage } from "./tokenStorage";

const KEY = "solace.session";
/** Until a change here is sure to have reached the other tabs. */
const ARRIVAL_MS = 100;

type Area = Pick<Storage, "getItem" | "setItem" | "removeItem">;

interface Replaced {
  readonly previous: string;
  readonly next: string | null;
}

export interface WebEnvironment {
  /** Functions, because a browser may refuse even to look at them. */
  readonly session: () => Area;
  readonly local: () => Area;
  readonly channel?: {
    postMessage(message: Replaced): void;
    onmessage: ((event: { data: Replaced }) => void) | null;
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

export function createWebTokenStorage(env: WebEnvironment = browser()): TokenStorage {
  /** What this tab holds. Tabs with the same text have the same session. */
  let mine: string | null = null;
  let isKept = false;
  let isStored = false;
  let onReplaced: (value: string | null) => boolean = () => true;

  /** Another tab replaced or ended the session this one holds. */
  const accept = (next: string | null): void => {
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
      if (mine !== null && data.previous === mine) accept(data.next);
    };
  }

  /** Another tab's copy may be a newer one, whose message was missed. */
  const catchUp = (): void => {
    if (!isKept || !isStored || mine === null) return;
    const now = env.local().getItem(KEY);
    if (now !== mine) accept(now);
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
      return mine;
    },

    async write(value) {
      const previous = mine;
      mine = value;
      isStored = false;
      if (previous !== null) env.channel?.postMessage({ next: value, previous });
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

    async clear() {
      const previous = mine;
      mine = null;
      if (previous !== null) env.channel?.postMessage({ next: null, previous });
      env.session().removeItem(KEY);
      removeKept(previous);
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
          .request(KEY, async () => {
            catchUp();
            const before = mine;
            try {
              resolve(await work());
            } catch (error) {
              reject(error instanceof Error ? error : new Error(String(error)));
            }
            // The next tab must not start before it can know about this.
            if (mine !== before) await new Promise((done) => setTimeout(done, ARRIVAL_MS));
          })
          .catch(reject);
      });
    },
  };
}
