/** Hides the app behind a PIN, after a start and after time away. */
import React from "react";
import { AppState, Platform, StyleSheet, View } from "react-native";

import { LockScreen } from "../features/auth/screens/LockScreen";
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
import { palette } from "../shared/theme";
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

const readAttempts = async (settings: Settings): Promise<Attempts> =>
  (await readJson<Attempts>(settings, ATTEMPTS_KEY)) ?? NO_ATTEMPTS;

/** Counted before the answer is known, so that closing the page is no way out. */
async function tryPin(settings: Settings, lock: SavedLock, pin: string): Promise<PinResult> {
  const attempts = await readAttempts(settings);
  const waitMs = waitLeft(attempts, Date.now());
  if (waitMs > 0) return { ok: false, waitMs };
  const ifWrong = afterWrongPin(attempts, Date.now());
  await settings.set({ key: ATTEMPTS_KEY, value: JSON.stringify(ifWrong) });
  if (!(await isRightPin(pin, lock))) {
    return { ok: false, waitMs: waitLeft(ifWrong, Date.now()) };
  }
  await settings.set({ key: ATTEMPTS_KEY, value: JSON.stringify(NO_ATTEMPTS) });
  return { ok: true };
}

export function LockProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const { hasFreshPassword, isAuthenticated, mode, signOut } = useAuth();
  const repositories = useRepositories();
  const { eraseData, isReady, settings } = repositories;

  /** The lock of the database that is open now. */
  const [loaded, setLoaded] = React.useState<{
    from: Repositories;
    lock: SavedLock | null;
  } | null>(null);
  const [isLocked, setIsLocked] = React.useState(false);
  const [isAway, setIsAway] = React.useState(false);
  const hasForgotten = React.useRef(false);
  /** Switched on since this database was asked for: no need to ask at once. */
  const isNew = React.useRef(false);
  const current = React.useRef(repositories);
  current.current = repositories;

  React.useEffect(() => {
    if (!isReady) {
      isNew.current = false;
      return undefined;
    }
    let cancelled = false;
    void (async () => {
      let lock: SavedLock | null = null;
      try {
        lock = await readJson<SavedLock>(settings, LOCK_KEY);
        if (lock && hasFreshPassword && hasForgotten.current) {
          await settings.set({ key: LOCK_KEY, value: "" });
          await settings.set({ key: ATTEMPTS_KEY, value: "" });
          lock = null;
        }
        hasForgotten.current = false;
      } catch (error) {
        logSilentFailure("lock.read", error);
      }
      if (cancelled) return;
      // Whoever has just typed the account's password has proven enough.
      setIsLocked(lock !== null && !hasFreshPassword && !isNew.current);
      setLoaded({ from: repositories, lock });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per database
  }, [repositories]);

  const lock = loaded?.from === repositories ? loaded.lock : null;
  const isOn = isAuthenticated && lock !== null;

  React.useEffect(() => {
    if (!isOn) return undefined;
    let leftAt: number | null = null;
    const subscription = AppState.addEventListener("change", (state) => {
      setIsAway(state !== "active");
      if (state !== "active") {
        leftAt ??= Date.now();
        return;
      }
      if (leftAt !== null && Date.now() - leftAt >= LOCK_AFTER_MS) setIsLocked(true);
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
    },
    [settings],
  );

  const value = React.useMemo<LockContextValue>(
    () => ({
      isOn,
      lockNow: () => setIsLocked(true),
      setUseBiometrics: async (use) => {
        if (lock) await save({ ...lock, useBiometrics: use });
      },
      turnOff: async (pin) => {
        if (!lock) return { ok: true };
        const result = await tryPin(settings, lock, pin);
        if (result.ok) await save(null);
        return result;
      },
      turnOn: async (pin) => {
        await settings.set({ key: ATTEMPTS_KEY, value: "" });
        await save(await createLock(pin));
      },
      useBiometrics: lock?.useBiometrics ?? false,
    }),
    [isOn, lock, save, settings],
  );

  const isChecking = isAuthenticated && isReady && loaded?.from !== repositories;
  const showLock = isOn && isLocked;
  // Phones show the last picture of the app when switching between apps.
  const isCovered = showLock || (isOn && isAway && Platform.OS !== "web");

  return (
    <LockContext.Provider value={value}>
      <View role="main" style={styles.fill}>
      <CoveredProvider value={isCovered}>
        {/* Stays mounted, so that nothing half-written is lost. */}
        <View style={isCovered ? styles.hidden : styles.fill}>{children}</View>
      </CoveredProvider>
      {isCovered && !showLock ? <View style={[styles.fill, styles.blank]} /> : null}
      {/* On top instead of hidden, for the moment it takes: hiding the page
          takes the focus away, and swallows what is being typed. */}
      {isChecking ? <View pointerEvents="none" style={[styles.over, styles.blank]} /> : null}
      {showLock && lock ? (
        <LockGate
          canErase={mode !== "remote"}
          useBiometrics={lock.useBiometrics}
          onTry={async (pin) => {
            const result = await tryPin(settings, lock, pin);
            if (result.ok) setIsLocked(false);
            return result;
          }}
          onBiometrics={() => setIsLocked(false)}
          onForgotten={async () => {
            if (mode === "remote") hasForgotten.current = true;
            else await eraseData();
            signOut();
          }}
        />
      ) : null}
      </View>
    </LockContext.Provider>
  );
}

function LockGate({
  canErase,
  useBiometrics,
  onTry,
  onBiometrics,
  onForgotten,
}: {
  canErase: boolean;
  useBiometrics: boolean;
  onTry: (pin: string) => Promise<PinResult>;
  onBiometrics: () => void;
  onForgotten: () => Promise<void>;
}): React.ReactElement {
  const [isHelpOpen, setIsHelpOpen] = React.useState(false);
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

  if (isHelpOpen) return <PublicCrisisSupport onClose={() => setIsHelpOpen(false)} />;
  return (
    <LockScreen
      canErase={canErase}
      onTry={onTry}
      onBiometrics={canUseBiometrics ? () => void ask() : undefined}
      onForgotten={onForgotten}
      onCrisisSupport={() => setIsHelpOpen(true)}
    />
  );
}

const styles = StyleSheet.create({
  blank: { backgroundColor: palette.midnight[950] },
  fill: { flex: 1 },
  hidden: { display: "none" },
  over: { ...StyleSheet.absoluteFillObject, zIndex: 1 },
});
