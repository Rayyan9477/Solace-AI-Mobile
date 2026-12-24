/**
 * Auth Context
 * @description Global authentication state management via React Context
 * @module App
 *
 * Provides auth state (isAuthenticated, hasCompletedOnboarding) and
 * methods (signIn, signOut, completeOnboarding) to the entire app.
 *
 * Two modes, fixed at build time (see `shared/services/backend/config`):
 *
 * - `demo`: no backend. Auth is a pair of flags in AsyncStorage and any
 *   well-formed credentials are accepted. The UI must label this.
 * - `remote`: a real session with the Solace user-service. The demo flags are
 *   never read, so a device that once ran the demo is not signed in.
 *
 * `misconfigured` builds can do neither, and say so at sign-in.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  ApiError,
  getBackend,
  type Backend,
  type BackendUser,
  CONSENT_VERSION,
  type NewAccount,
} from "../shared/services/backend";
import { logSilentFailure } from "../shared/utils/logSilentFailure";
import { draftsBelongTo, forgetDrafts } from "../features/chat/drafts";
import { describeServiceFailure, type ActionResult } from "./accountActions";

const AUTH_STORAGE_KEY = "@solace/auth_state";

/** Per user, so a session that expires does not repeat onboarding. */
const onboardingKey = (userId: string): string =>
  `@solace/onboarding_complete/${userId}`;

/** Holds the version agreed to, so a new version asks again. */
const consentKey = (userId: string): string => `@solace/consent/${userId}`;

export interface SignInCredentials {
  readonly email: string;
  readonly password: string;
  /** Stay signed in on this device; otherwise until the tab is closed. */
  readonly keep?: boolean;
}

export type SignInResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly message: string;
      /** Right password, but the address was never confirmed. */
      readonly mustConfirmEmail?: boolean;
      /** The server does not say whether that is the reason, so it is offered. */
      readonly mayNeedConfirming?: boolean;
    };

export type SignUpResult =
  | { readonly status: "signedIn" }
  /** The address has to be confirmed, or already has an account. */
  | { readonly status: "checkInbox" }
  | { readonly status: "failed"; readonly message: string };

interface AuthContextType {
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
  /** Has agreed to the current documents. Asked before onboarding. */
  hasConsented: boolean;
  isLoading: boolean;
  /** Signed in, but the server is still being asked about the agreements. */
  isCheckingConsent: boolean;
  mode: Backend["mode"];
  /** Who is signed in. Always null in demo mode, which knows no one. */
  user: BackendUser | null;
  /** The server ended the last session; cleared by the next sign-in. */
  sessionExpired: boolean;
  /** The account's password was typed since the app was opened. */
  hasFreshPassword: boolean;
  signIn: (credentials: SignInCredentials) => Promise<SignInResult>;
  /** The name given while signing up, to greet someone with in the demo. */
  signUpName: string | null;
  signUp: (account: NewAccount & { keep?: boolean }) => Promise<SignUpResult>;
  acceptConsents: (choices: { crisisContact: boolean }) => Promise<ActionResult>;
  /** On success the device may still have been signed out; see `sessionNotice`. */
  changePassword: (current: string, next: string) => Promise<ActionResult>;
  updateDisplayName: (name: string) => Promise<ActionResult>;
  /**
   * Deletes the account on the server and signs out.
   * @param eraseLocal - erases what is on this device, once the server agreed,
   *   and answers whether that worked
   */
  deleteAccount: (
    password: string,
    eraseLocal: () => Promise<boolean>,
  ) => Promise<ActionResult>;
  /** Something to say on the sign-in screen, about how the last session ended. */
  sessionNotice: string | null;
  signOut: () => void;
  completeOnboarding: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthState {
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
  hasConsented: boolean;
}

type AuthStateUpdate = AuthState | ((prev: AuthState) => AuthState);

const DEFAULT_AUTH_STATE: AuthState = {
  isAuthenticated: false,
  hasCompletedOnboarding: false,
  hasConsented: false,
};

/** Say what happened and what to do next; never a code. */
export function describeSignInFailure(error: unknown): string {
  switch (error instanceof ApiError ? error.kind : undefined) {
    case "forbidden":
      return "This account can't sign in right now. Please contact the person who invited you.";
    case "unauthorized":
      return "That email and password don't match. Please try again.";
    case "network":
    case "timeout":
      return "We can't reach Solace right now. Check your connection and try again.";
    case "rate_limited":
      return "Too many attempts. Please wait a minute and try again.";
    default:
      return "Sign in isn't working right now. Please try again in a little while.";
  }
}

const DEMO_ONLY = "This is the demo. It has no accounts to change.";

/** After typing the current password: was it wrong, or did something break? */
function describePasswordFailure(error: unknown): string {
  if (error instanceof ApiError && error.code === "REAUTH_REQUIRED") {
    return "For your safety, please enter your password once more.";
  }
  const isWrongPassword =
    error instanceof ApiError &&
    (error.kind === "unauthorized" || error.kind === "rejected");
  return isWrongPassword
    ? "That isn't your current password. Please try again."
    : describeServiceFailure(error);
}

async function readOnboarded(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(onboardingKey(userId))) === "true";
  } catch (error) {
    logSilentFailure("auth.readOnboarding", error);
    return false;
  }
}

async function remembersConsent(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(consentKey(userId))) === CONSENT_VERSION;
  } catch (error) {
    logSilentFailure("auth.readConsent", error);
    return false;
  }
}

async function askForConsent(
  backend: Extract<Backend, { mode: "remote" }>,
  userId: string,
): Promise<boolean> {
  try {
    if (!(await backend.account.hasRequiredConsents())) return false;
    await AsyncStorage.setItem(consentKey(userId), CONSENT_VERSION);
    return true;
  } catch (error) {
    // Asking once too often is the safe side.
    logSilentFailure("auth.readConsent", error);
    return false;
  }
}

/** After a wait: is this still the person who asked? */
const isStillSignedIn = (
  backend: Extract<Backend, { mode: "remote" }>,
  asker: BackendUser | null,
): boolean => backend.auth.currentUser()?.id === asker?.id;

async function forgetOnThisDevice(userId: string): Promise<void> {
  try {
    await AsyncStorage.multiRemove([consentKey(userId), onboardingKey(userId)]);
  } catch (error) {
    logSilentFailure("auth.forget", error);
  }
}

/**
 * AuthProvider Component
 * Wraps the app to provide auth state via context.
 */
export function AuthProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const backend = getBackend();
  const [authState, setAuthState] = useState<AuthState>(DEFAULT_AUTH_STATE);
  const authStateRef = useRef<AuthState>(DEFAULT_AUTH_STATE);
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingConsent, setIsCheckingConsent] = useState(false);
  const [user, setUser] = useState<BackendUser | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [hasFreshPassword, setHasFreshPassword] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [signUpName, setSignUpName] = useState<string | null>(null);

  useEffect(() => {
    authStateRef.current = authState;
  }, [authState]);

  // Load persisted auth state on mount (demo)
  useEffect(() => {
    if (backend.mode !== "demo") return;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (
            typeof parsed === 'object' && parsed !== null &&
            typeof parsed.isAuthenticated === 'boolean' &&
            typeof parsed.hasCompletedOnboarding === 'boolean'
          ) {
            setAuthState({ ...parsed, hasConsented: parsed.hasConsented === true });
          } else {
            console.error("Invalid auth state in storage, using defaults");
          }
        }
      } catch {
        // Silently fall back to default state
      } finally {
        setIsLoading(false);
      }
    })();
  }, [backend]);

  // Restore the server session on mount (remote)
  useEffect(() => {
    if (backend.mode === "demo") return;
    if (backend.mode === "misconfigured") {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    const unsubscribe = backend.auth.onEnded((reason) => {
      setUser(null);
      setAuthState(DEFAULT_AUTH_STATE);
      setSessionExpired(reason === "expired");
      setSessionNotice(reason === "expired" ? null : "You signed out in another tab.");
      if (reason !== "expired") forgetDrafts();
    });
    void (async () => {
      const restored = await backend.auth.restore();
      const [onboarded, consented] = restored
        ? await Promise.all([
            readOnboarded(restored.id),
            remembersConsent(restored.id),
          ])
        : [false, false];
      if (cancelled) return;
      if (restored) {
        draftsBelongTo(restored.id);
        setUser(restored);
        setAuthState({
          hasCompletedOnboarding: onboarded,
          hasConsented: consented,
          isAuthenticated: true,
        });
      }
      // Open the app before asking the server anything. Someone offline still
      // needs their own data and the crisis screen, not a spinner.
      setIsCheckingConsent(restored !== null && !consented);
      setIsLoading(false);
      if (!restored) return;
      if (!consented) {
        const isAgreed = await askForConsent(backend, restored.id);
        if (cancelled) return;
        setIsCheckingConsent(false);
        if (isAgreed && backend.auth.currentUser()?.id === restored.id) {
          setAuthState((prevState) => ({ ...prevState, hasConsented: true }));
        }
      }
      try {
        const fresh = await backend.auth.refreshProfile();
        // Someone else may have signed in while the answer was on its way.
        if (!cancelled) setUser((current) => (current?.id === fresh.id ? fresh : current));
      } catch (error) {
        // A rejected session has already gone through `onExpired`.
        logSilentFailure("auth.refreshProfile", error);
      }
    })();
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [backend]);

  // Persist auth state on change (demo)
  const persistState = useCallback(async (update: AuthStateUpdate) => {
    try {
      const nextState = typeof update === "function" ? update(authStateRef.current) : update;
      authStateRef.current = nextState;
      setAuthState(nextState);
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextState));
    } catch (error) {
      console.error("Failed to persist auth state:", error);
    }
  }, []);

  const signIn = useCallback(async (
    { email, password, keep }: SignInCredentials,
  ): Promise<SignInResult> => {
    if (backend.mode === "misconfigured") {
      return {
        ok: false,
        message: "This version of the app isn't set up to sign in. Please contact support.",
      };
    }
    if (backend.mode === "demo") {
      await persistState((prevState) => ({ ...prevState, isAuthenticated: true }));
      return { ok: true };
    }
    try {
      const signedIn = await backend.auth.signIn(email, password, { keep });
      const [onboarded, consented] = await Promise.all([
        readOnboarded(signedIn.id),
        remembersConsent(signedIn.id).then(
          (remembered) => remembered || askForConsent(backend, signedIn.id),
        ),
      ]);
      setHasFreshPassword(true);
      draftsBelongTo(signedIn.id);
      setUser(signedIn);
      setSessionExpired(false);
      setSessionNotice(null);
      setAuthState({
        hasCompletedOnboarding: onboarded,
        hasConsented: consented,
        isAuthenticated: true,
      });
      return { ok: true };
    } catch (error) {
      logSilentFailure("auth.signIn", error);
      return {
        message: describeSignInFailure(error),
        mayNeedConfirming: error instanceof ApiError && error.kind === "unauthorized",
        mustConfirmEmail: error instanceof ApiError && error.code === "EMAIL_NOT_VERIFIED",
        ok: false,
      };
    }
  }, [backend, persistState]);

  const signUp = useCallback(async (
    { keep, ...account }: NewAccount & { keep?: boolean },
  ): Promise<SignUpResult> => {
    if (backend.mode !== "remote") {
      setSignUpName(account.displayName);
      const result = await signIn({ ...account, keep });
      return result.ok ? { status: "signedIn" } : { message: result.message, status: "failed" };
    }
    let canSignIn: boolean;
    try {
      canSignIn = await backend.account.register(account);
    } catch (error) {
      logSilentFailure("auth.signUp", error);
      const refused = error instanceof ApiError && error.kind === "rejected";
      return {
        message: refused
          ? "That didn't go through. Please check the email address and try again."
          : describeServiceFailure(error),
        status: "failed",
      };
    }
    if (!canSignIn) return { status: "checkInbox" };
    // Refused where the address has to be confirmed first, or already had an
    // account with another password. The app cannot tell which.
    return (await signIn({ ...account, keep })).ok ? { status: "signedIn" } : { status: "checkInbox" };
  }, [backend, signIn]);

  const acceptConsents = useCallback(async (
    choices: { crisisContact: boolean },
  ): Promise<ActionResult> => {
    if (backend.mode !== "remote") {
      await persistState((prevState) => ({ ...prevState, hasConsented: true }));
      return { ok: true };
    }
    const current = backend.auth.currentUser();
    try {
      await backend.account.recordConsents(choices);
    } catch (error) {
      logSilentFailure("auth.acceptConsents", error);
      const isOutdated = error instanceof ApiError && error.code === "CONSENT_VERSION_MISMATCH";
      return {
        message: isOutdated
          ? "There is a newer version of these agreements. Please reload or update Solace to read it."
          : describeServiceFailure(error),
        ok: false,
      };
    }
    if (!isStillSignedIn(backend, current)) return { ok: true };
    if (current) {
      AsyncStorage.setItem(consentKey(current.id), CONSENT_VERSION).catch((error: unknown) =>
        logSilentFailure("auth.saveConsent", error),
      );
    }
    setAuthState((prevState) => ({ ...prevState, hasConsented: true }));
    return { ok: true };
  }, [backend, persistState]);

  const endSession = useCallback((notice: string) => {
    setUser(null);
    setSessionExpired(false);
    setSessionNotice(notice);
    setAuthState(DEFAULT_AUTH_STATE);
  }, []);

  const changePassword = useCallback(async (
    current: string,
    next: string,
  ): Promise<ActionResult> => {
    if (backend.mode !== "remote") return { message: DEMO_ONLY, ok: false };
    try {
      if (!(await backend.account.changePassword(current, next))) {
        endSession("Your password is changed. Please sign in with the new one.");
        return { ok: true };
      }
      // Another tab may have ended the old session in the meantime, and this
      // one is signed in with the new password.
      const signedIn = backend.auth.currentUser();
      if (signedIn && !authStateRef.current.isAuthenticated) {
        const [onboarded, consented] = await Promise.all([
          readOnboarded(signedIn.id),
          remembersConsent(signedIn.id),
        ]);
        setUser(signedIn);
        setSessionExpired(false);
        setSessionNotice(null);
        setAuthState({
          hasCompletedOnboarding: onboarded,
          hasConsented: consented,
          isAuthenticated: true,
        });
      }
      return { ok: true };
    } catch (error) {
      logSilentFailure("auth.changePassword", error);
      return { message: describePasswordFailure(error), ok: false };
    }
  }, [backend, endSession]);

  const updateDisplayName = useCallback(async (name: string): Promise<ActionResult> => {
    if (backend.mode !== "remote") return { message: DEMO_ONLY, ok: false };
    try {
      const renamed = await backend.account.updateDisplayName(name);
      setUser((current) => (current?.id === renamed.id ? renamed : current));
      return { ok: true };
    } catch (error) {
      logSilentFailure("auth.updateDisplayName", error);
      return { message: describeServiceFailure(error), ok: false };
    }
  }, [backend]);

  const deleteAccount = useCallback(async (
    password: string,
    eraseLocal: () => Promise<boolean>,
  ): Promise<ActionResult> => {
    if (backend.mode !== "remote") return { message: DEMO_ONLY, ok: false };
    const current = backend.auth.currentUser();
    try {
      await backend.account.deleteAccount(password);
    } catch (error) {
      logSilentFailure("auth.deleteAccount", error);
      return { message: describePasswordFailure(error), ok: false };
    }
    const isErased = await eraseLocal();
    forgetDrafts();
    if (current) {
      await Promise.all([
        forgetOnThisDevice(current.id),
        backend.conversations.clear(current.id).catch((error: unknown) =>
          logSilentFailure("conversations.clear", error),
        ),
      ]);
    }
    endSession(
      isErased
        ? "Your account is deleted. Thank you for trying Solace."
        : "Your account is deleted, but what was saved on this device could not be erased. Clearing this site's data, or removing the app, does that.",
    );
    void backend.auth.signOut();
    return { ok: true };
  }, [backend, endSession]);

  const signOut = useCallback(() => {
    setHasFreshPassword(false);
    setSignUpName(null);
    setSessionNotice(null);
    forgetDrafts();
    if (backend.mode !== "remote") {
      void persistState(DEFAULT_AUTH_STATE);
      return;
    }
    setUser(null);
    setSessionExpired(false);
    setAuthState(DEFAULT_AUTH_STATE);
    void backend.auth.signOut();
  }, [backend, persistState]);

  const completeOnboarding = useCallback(() => {
    if (backend.mode !== "remote") {
      void persistState((prevState) => ({ ...prevState, hasCompletedOnboarding: true }));
      return;
    }
    setAuthState((prevState) => ({ ...prevState, hasCompletedOnboarding: true }));
    const current = backend.auth.currentUser();
    if (!current) return;
    AsyncStorage.setItem(onboardingKey(current.id), "true").catch((error: unknown) => {
      logSilentFailure("auth.completeOnboarding", error);
    });
  }, [backend, persistState]);

  const contextValue = useMemo(() => ({
    ...authState,
    acceptConsents,
    changePassword,
    completeOnboarding,
    deleteAccount,
    hasFreshPassword,
    isCheckingConsent,
    isLoading,
    mode: backend.mode,
    sessionExpired,
    sessionNotice,
    signIn,
    signOut,
    signUp,
    signUpName,
    updateDisplayName,
    user,
  }), [acceptConsents, authState, backend.mode, changePassword, completeOnboarding, deleteAccount, hasFreshPassword, isCheckingConsent, isLoading, sessionExpired, sessionNotice, signIn, signOut, signUp, signUpName, updateDisplayName, user]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * useAuth Hook
 * Access auth state and methods from any component within AuthProvider.
 * @throws Error if used outside AuthProvider
 */
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
