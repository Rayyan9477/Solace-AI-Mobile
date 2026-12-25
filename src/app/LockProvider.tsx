/** Hides the app behind a PIN, after a start and after time away. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import React from "react";
import { AppState, Platform, StyleSheet, View } from "react-native";

import { LockScreen, LockWaitScreen } from "../features/auth/screens/LockScreen";
import { askBiometrics, hasBiometrics } from "../shared/lock/biometrics";
import { CoveredProvider } from "../shared/lock/covered";
import {
  afterWrongPin,
  createLock,
  isRightPin,
  NO_ATTEMPTS,
  waitLeft,
  type Attempts,
  type SavedLock,
} from "../shared/lock/pin";
import { openTabChannel } from "../shared/platform/tabs";
import { useTheme } from "../shared/theme/useTheme";
import { logSilentFailure } from "../shared/utils/logSilentFailure";
import { useAuth } from "./AuthContext";
import { PublicCrisisSupport } from "./navigation/stacks/CrisisStack";
import { useRepositories, type Repositories } from "./providers/RepositoryProvider";

export const LOCK_KEY = "lock";
const ATTEMPTS_KEY = "lock.attempts";
/** Long enough to answer a message, short enough for a phone left on a table. */
export const LOCK_AFTER_MS = 2 * 60 * 1000;

export type PinResult = { readonly ok: true } | { readonly ok: false; readonly waitMs: number };

interface LockContextValue {
  readonly isOn: boolean;
  readonly useBiometrics: boolean;
  turnOn(pin: string): Promise<void>;
  turnOff(pin: string): Promise<PinResult>;
  setUseBiometrics(use: boolean): Promise<void>;
  lockNow(): void;
}

const unavailable = async (): Promise<never> => {
  throw new Error("LockProvider is missing");
};
const LockContext = React.createContext<LockContextValue>({
  isOn: false,
  lockNow: () => undefined,
  setUseBiometrics: unavailable,
  turnOff: unavailable,
  turnOn: unavailable,
  useBiometrics: false,
});

export const useLock = (): LockContextValue => React.useContext(LockContext);

type Settings = Repositories["settings"];

async function readJson<T>(settings: Settings, key: string): Promise<T | null> {
  const stored = await settings.getValue(key);
  return stored ? (JSON.parse(stored) as T) : null;
}

/**
 * Whether there is a lock is also kept outside the database, to know it before
 * the database is open, and if it never opens.
 */
const isOnKey = (who: string): string => `@solace/lock_on/${who}`;

/** Whose PIN is to go once they have signed in with their password. */
const forgottenKey = (who: string): string => `@solace/lock_forgotten/${who}`;

async function rememberIsOn(who: string, isOn: boolean): Promise<void> {
  try {
    if (isOn) await AsyncStorage.setItem(isOnKey(who), "1");
    else await AsyncStorage.removeItem(isOnKey(who));
  } catch (error) {
    logSilentFailure("lock.remember", error);
  }
}

/** With the diary erased there is nothing left to lock. */
export const forgetLock = async (who = "device"): Promise<void> => {
  await rememberIsOn(who, false);
  await AsyncStorage.removeItem(forgottenKey(who)).catch(() => undefined);
};

interface TabMessage {
  readonly who: string;
  readonly type: "changed" | "lockNow";
}

const readAttempts = async (settings: Settings): Promise<Attempts> =>
  (await readJson<Attempts>(settings, ATTEMPTS_KEY)) ?? NO_ATTEMPTS;

/** Counted before the answer is known, so that closing the page is no way out. */
async function tryPin(
  settings: Settings,
  lock: SavedLock,
  pin: string,
  unsaved: { current: Attempts },
): Promise<PinResult> {
  // On a full device nothing can be written, and the right PIN still has to
  // open the app. Then the count lasts as long as the page.
  const count = async (attempts: Attempts): Promise<void> => {
    unsaved.current = attempts;
    try {
      await settings.set({ key: ATTEMPTS_KEY, value: JSON.stringify(attempts) });
    } catch (error) {
      logSilentFailure("lock.attempts", error);
    }
  };
  const stored = await readAttempts(settings);
  const attempts = unsaved.current.count > stored.count ? unsaved.current : stored;
  const waitMs = waitLeft(attempts, Date.now());
  if (waitMs > 0) return { ok: false, waitMs };
  const ifWrong = afterWrongPin(attempts, Date.now());
  await count(ifWrong);
  if (!(await isRightPin(pin, lock))) {
    return { ok: false, waitMs: waitLeft(ifWrong, Date.now()) };
  }
  await count(NO_ATTEMPTS);
  return { ok: true };
}

export function LockProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const { palette } = useTheme();
  const { hasFreshPassword, isAuthenticated, mode, signOut, user } = useAuth();
  const who = user?.id ?? "device";
  const repositories = useRepositories();
  const { eraseData, failed, isReady, retry, settings } = repositories;

  /** The lock of the database that is open now. */
  const [loaded, setLoaded] = React.useState<{
    from: Repositories;
    lock: SavedLock | null;
  } | null>(null);
  const [isLocked, setIsLocked] = React.useState(false);
  const [isAway, setIsAway] = React.useState(false);
  /** Crisis support, in front of the lock. */
  const [isHelpOpen, setIsHelpOpen] = React.useState(isAtCrisisPage);
  const coverNow = React.useCallback((): void => {
    setIsHelpOpen(isAtCrisisPage());
    setIsLocked(true);
  }, []);
  /** What was remembered about this person's lock, once it has been read. */
  const [remembered, setRemembered] = React.useState<{ who: string; isOn: boolean } | null>(null);
  /** Counts up when another tab switched the lock on or off. */
  const [changes, setChanges] = React.useState(0);
  const [cannotRead, setCannotRead] = React.useState(false);
  const unsaved = React.useRef<Attempts>(NO_ATTEMPTS);
  /** Switched on since this database was asked for: no need to ask at once. */
  const isNew = React.useRef(false);
  const current = React.useRef(repositories);
  current.current = repositories;
  /** Read into `isLocked` once for each time someone opens a database. */
  const openedFor = React.useRef<Repositories | null>(null);

  React.useEffect(() => {
    if (!isAuthenticated) return undefined;
    let cancelled = false;
    AsyncStorage.getItem(isOnKey(who)).then(
      (stored) => !cancelled && setRemembered({ isOn: stored === "1", who }),
      (error: unknown) => {
        logSilentFailure("lock.recall", error);
        // Without any storage there can be no lock either.
        if (!cancelled) setRemembered({ isOn: false, who });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, who]);

  React.useEffect(() => {
    if (!isReady || !isAuthenticated) {
      // Also forgets the lock of a diary that was erased.
      isNew.current = false;
      openedFor.current = null;
      unsaved.current = NO_ATTEMPTS;
      setLoaded(null);
      return undefined;
    }
    let cancelled = false;
    void (async () => {
      let lock: SavedLock | null = null;
      try {
        lock = await readJson<SavedLock>(settings, LOCK_KEY);
        if (lock && hasFreshPassword && (await AsyncStorage.getItem(forgottenKey(who)))) {
          await settings.set({ key: LOCK_KEY, value: "" });
          await settings.set({ key: ATTEMPTS_KEY, value: "" });
          lock = null;
          await AsyncStorage.removeItem(forgottenKey(who));
        }
      } catch (error) {
        logSilentFailure("lock.read", error);
        // Not knowing is no reason to open. What is locked stays locked.
        if (!cancelled) setCannotRead(true);
        return;
      }
      if (cancelled) return;
      setCannotRead(false);
      const isFirst = openedFor.current !== repositories;
      openedFor.current = repositories;
      setIsLocked((wasLocked) => {
        if (!lock) return false;
        // Whoever has just typed the account's password has proven enough.
        return isFirst ? !hasFreshPassword && !isNew.current : wasLocked;
      });
      setLoaded({ from: repositories, lock });
      void rememberIsOn(who, lock !== null);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per database, and when told
  }, [changes, isAuthenticated, repositories]);

  const channel = React.useRef<ReturnType<typeof openTabChannel<TabMessage>>>(null);
  React.useEffect(() => {
    if (!isAuthenticated) return undefined;
    const opened = openTabChannel<TabMessage>("solace.lock", (message) => {
      if (message.who !== who) return;
      if (message.type === "lockNow") coverNow();
      else setChanges((count) => count + 1);
    });
    channel.current = opened;
    return () => {
      channel.current = null;
      opened?.close();
    };
  }, [isAuthenticated, who]);

  const lock = loaded?.from === repositories ? loaded.lock : null;
  const isOn = isAuthenticated && lock !== null;

  React.useEffect(() => {
    if (!isOn) return undefined;
    // Switched on from another tab while nobody looks at this one.
    let leftAt: number | null = AppState.currentState === "background" ? Date.now() : null;
    const subscription = AppState.addEventListener("change", (state) => {
      setIsAway(state !== "active");
      if (state !== "active") {
        leftAt ??= Date.now();
        return;
      }
      if (leftAt !== null && Date.now() - leftAt >= LOCK_AFTER_MS) coverNow();
      leftAt = null;
    });
    return () => subscription.remove();
  }, [isOn]);

  const save = React.useCallback(
    async (next: SavedLock | null): Promise<void> => {
      await settings.set({ key: LOCK_KEY, value: next ? JSON.stringify(next) : "" });
      // The storage may have finished opening while this was waiting for it.
      isNew.current = true;
      setLoaded({ from: current.current, lock: next });
      await rememberIsOn(who, next !== null);
      channel.current?.post({ type: "changed", who });
    },
    [settings, who],
  );

  const value = React.useMemo<LockContextValue>(
    () => ({
      isOn,
      lockNow: () => {
        coverNow();
        channel.current?.post({ type: "lockNow", who });
      },
      setUseBiometrics: async (use) => {
        if (lock) await save({ ...lock, useBiometrics: use });
      },
      turnOff: async (pin) => {
        if (!lock) return { ok: true };
        const result = await tryPin(settings, lock, pin, unsaved);
        if (result.ok) await save(null);
        return result;
      },
      turnOn: async (pin) => {
        await settings.set({ key: ATTEMPTS_KEY, value: "" });
        await save(await createLock(pin));
      },
      useBiometrics: lock?.useBiometrics ?? false,
    }),
    [isOn, lock, save, settings, who],
  );

  // Conversations come from the server, and could show before the diary opens.
  const isUnknown = isAuthenticated && loaded?.from !== repositories;
  const isRemembered = remembered?.who === who;
  const isChecking = isUnknown && !isRemembered;
  // The account's password proves as much as the PIN, and still works when the
  // PIN cannot be checked because the storage is broken.
  const isWaiting = isUnknown && isRemembered && remembered.isOn && !hasFreshPassword;
  const showLock = isOn && isLocked;
  // Phones show the last picture of the app when switching between apps.
  const isCovered = showLock || isWaiting || (isOn && isAway && Platform.OS !== "web");

  return (
    <LockContext.Provider value={value}>
      <View role="main" style={styles.fill}>
      <CoveredProvider value={isCovered}>
        {/* Stays mounted, so that nothing half-written is lost. */}
        <View style={isCovered ? styles.hidden : styles.fill}>{children}</View>
      </CoveredProvider>
      {isCovered && !showLock && !isWaiting ? <View style={[styles.fill, { backgroundColor: palette.midnight[950] }]} /> : null}
      {/* On top instead of hidden, for the moment it takes: hiding the page
          takes the focus away, and swallows what is being typed. */}
      {isChecking ? <View pointerEvents="none" style={[styles.over, { backgroundColor: palette.midnight[950] }]} /> : null}
      {isWaiting ? (
        <LockWait
          isHelpOpen={isHelpOpen}
          onHelp={setIsHelpOpen}
          failed={failed || cannotRead}
          onRetry={failed ? retry : () => setChanges((count) => count + 1)}
          onSignOut={mode === "remote" ? signOut : undefined}
        />
      ) : null}
      {showLock && lock ? (
        <LockGate
          isHelpOpen={isHelpOpen}
          onHelp={setIsHelpOpen}
          canErase={mode !== "remote"}
          useBiometrics={lock.useBiometrics}
          onTry={async (pin) => {
            const result = await tryPin(settings, lock, pin, unsaved);
            if (result.ok) setIsLocked(false);
            return result;
          }}
          onBiometrics={() => setIsLocked(false)}
          onForgotten={async () => {
            // Kept, because signing in again may well be after a reload.
            if (mode === "remote") await AsyncStorage.setItem(forgottenKey(who), "1");
            else await eraseData();
            signOut();
          }}
        />
      ) : null}
      </View>
    </LockContext.Provider>
  );
}

/** Whoever opens the address of the crisis page is not asked for a PIN first. */
const isAtCrisisPage = (): boolean =>
  Platform.OS === "web" && /^\/crisis\/?$/.test(globalThis.location?.pathname ?? "");

/** There is a PIN, but it cannot be asked for until the diary is open. */
function LockWait({
  isHelpOpen,
  onHelp,
  failed,
  onRetry,
  onSignOut,
}: {
  isHelpOpen: boolean;
  onHelp: (isOpen: boolean) => void;
  failed: boolean;
  onRetry: () => void;
  onSignOut?: () => void;
}): React.ReactElement {
  if (isHelpOpen) return <PublicCrisisSupport onClose={() => onHelp(false)} />;
  return (
    <LockWaitScreen
      failed={failed}
      onRetry={onRetry}
      onSignOut={onSignOut}
      onCrisisSupport={() => onHelp(true)}
    />
  );
}

function LockGate({
  isHelpOpen,
  onHelp,
  canErase,
  useBiometrics,
  onTry,
  onBiometrics,
  onForgotten,
}: {
  isHelpOpen: boolean;
  onHelp: (isOpen: boolean) => void;
  canErase: boolean;
  useBiometrics: boolean;
  onTry: (pin: string) => Promise<PinResult>;
  onBiometrics: () => void;
  onForgotten: () => Promise<void>;
}): React.ReactElement {
  const [canUseBiometrics, setCanUseBiometrics] = React.useState(false);
  const succeed = React.useRef(onBiometrics);
  succeed.current = onBiometrics;

  const ask = React.useCallback(async (): Promise<void> => {
    try {
      if (await askBiometrics()) succeed.current();
    } catch (error) {
      logSilentFailure("lock.biometrics", error);
    }
  }, []);
  React.useEffect(() => {
    if (!useBiometrics) return;
    hasBiometrics().then(
      (available) => {
        setCanUseBiometrics(available);
        if (available) void ask();
      },
      (error: unknown) => logSilentFailure("lock.hasBiometrics", error),
    );
  }, [ask, useBiometrics]);

  if (isHelpOpen) return <PublicCrisisSupport onClose={() => onHelp(false)} />;
  return (
    <LockScreen
      canErase={canErase}
      onTry={onTry}
      onBiometrics={canUseBiometrics ? () => void ask() : undefined}
      onForgotten={onForgotten}
      onCrisisSupport={() => onHelp(true)}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: "none" },
  over: { ...StyleSheet.absoluteFillObject, zIndex: 1 },
});
