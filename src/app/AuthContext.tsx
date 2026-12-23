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
} from "../shared/services/backend";
import { logSilentFailure } from "../shared/utils/logSilentFailure";

const AUTH_STORAGE_KEY = "@solace/auth_state";

/** Per user, so a session that expires does not repeat onboarding. */
const onboardingKey = (userId: string): string =>
  `@solace/onboarding_complete/${userId}`;

export interface SignInCredentials {
  readonly email: string;
  readonly password: string;
}

export type SignInResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string };

interface AuthContextType {
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
  isLoading: boolean;
  mode: Backend["mode"];
  /** Who is signed in. Always null in demo mode, which knows no one. */
  user: BackendUser | null;
  /** The server ended the last session; cleared by the next sign-in. */
  sessionExpired: boolean;
  signIn: (credentials: SignInCredentials) => Promise<SignInResult>;
  signOut: () => void;
  completeOnboarding: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthState {
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
}

type AuthStateUpdate = AuthState | ((prev: AuthState) => AuthState);

const DEFAULT_AUTH_STATE: AuthState = {
  isAuthenticated: false,
  hasCompletedOnboarding: false,
};

/** Say what happened and what to do next; never a code. */
export function describeSignInFailure(error: unknown): string {
  switch (error instanceof ApiError ? error.kind : undefined) {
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

async function readOnboarded(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(onboardingKey(userId))) === "true";
  } catch (error) {
    logSilentFailure("auth.readOnboarding", error);
    return false;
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
  const [user, setUser] = useState<BackendUser | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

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
            setAuthState(parsed);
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
    const unsubscribe = backend.auth.onExpired(() => {
      setUser(null);
      setAuthState(DEFAULT_AUTH_STATE);
      setSessionExpired(true);
    });
    void (async () => {
      const restored = await backend.auth.restore();
      const onboarded = restored ? await readOnboarded(restored.id) : false;
      if (cancelled) return;
      if (restored) {
        setUser(restored);
        setAuthState({ isAuthenticated: true, hasCompletedOnboarding: onboarded });
      }
      // Open the app before asking the server anything. Someone offline still
      // needs their own data and the crisis screen, not a spinner.
      setIsLoading(false);
      if (!restored) return;
      try {
        const fresh = await backend.auth.refreshProfile();
        if (!cancelled) setUser(fresh);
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
    { email, password }: SignInCredentials,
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
      const signedIn = await backend.auth.signIn(email, password);
      const onboarded = await readOnboarded(signedIn.id);
      setUser(signedIn);
      setSessionExpired(false);
      setAuthState({ isAuthenticated: true, hasCompletedOnboarding: onboarded });
      return { ok: true };
    } catch (error) {
      logSilentFailure("auth.signIn", error);
      return { ok: false, message: describeSignInFailure(error) };
    }
  }, [backend, persistState]);

  const signOut = useCallback(() => {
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
    isAuthenticated: authState.isAuthenticated,
    hasCompletedOnboarding: authState.hasCompletedOnboarding,
    isLoading,
    mode: backend.mode,
    user,
    sessionExpired,
    signIn,
    signOut,
    completeOnboarding,
  }), [authState.isAuthenticated, authState.hasCompletedOnboarding, isLoading, backend.mode, user, sessionExpired, signIn, signOut, completeOnboarding]);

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
