/**
 * Signed-in session against the Solace user-service.
 *
 * @description Owns the token pair and is the only thing that touches it.
 *
 *   The backend rotates refresh tokens and treats a replayed one as stolen: it
 *   revokes every session the user has. So refresh is single-flight — any
 *   number of requests that find the token expired share one refresh call.
 *
 *   A rejected refresh ends the session. A refresh that fails because the
 *   network is down does not: being offline is not being signed out.
 *
 *   Answers can arrive after someone else has signed in. Whatever changes the
 *   session first checks that it is still the one that asked.
 *
 * @module shared/services/backend
 */

import { logSilentFailure } from "../../utils/logSilentFailure";
import {
  ApiError,
  asRecord,
  requestJson,
  stringField,
  type FetchLike,
  type JsonRequest,
} from "./http";
import type { TokenStorage } from "./tokenStorage";

export interface BackendUser {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
}

interface Tokens {
  readonly accessToken: string;
  readonly refreshToken: string;
  /** Epoch ms after which the access token should not be used. */
  readonly expiresAt: number;
}

interface StoredSession extends Tokens {
  readonly user: BackendUser;
}

export type SessionEnd = "expired" | "signedOutElsewhere";

export interface AuthSession {
  /** Load the saved session. Local only, so it is safe to call offline. */
  restore(): Promise<BackendUser | null>;
  /** `keep`: stay signed in beyond this tab. Unchanged if left out. */
  signIn(
    email: string,
    password: string,
    options?: { keep?: boolean },
  ): Promise<BackendUser>;
  /** Re-read `/users/me`, which also proves the session is still valid. */
  refreshProfile(): Promise<BackendUser>;
  /** Always signs out locally; telling the server is best effort. */
  signOut(): Promise<void>;
  /** Make an authenticated request, refreshing the token when needed. */
  request(url: string, init?: Omit<JsonRequest, "accessToken">): Promise<unknown>;
  /** Replaces the tokens now, for a change that the old ones do not show. */
  renew(): Promise<void>;
  currentUser(): BackendUser | null;
  /**
   * Called when the session ends other than by signing out here: the server
   * ended it, or another tab signed out.
   */
  onEnded(listener: (reason: SessionEnd) => void): () => void;
}

export interface AuthSessionDeps {
  readonly userServiceUrl: string;
  readonly storage: TokenStorage;
  readonly fetchImpl: FetchLike;
  readonly now?: () => number;
}

/** These 401s are about the password just typed, not about the session. */
const PASSWORD_REFUSALS = new Set([
  "INVALID_CREDENTIALS",
  "INVALID_PASSWORD",
  // The session is fine. The password was asked for too long ago.
  "REAUTH_REQUIRED",
]);

const isPasswordRefusal = (error: ApiError): boolean =>
  error.code !== undefined && PASSWORD_REFUSALS.has(error.code);

/** Two tries have to fit into the time other tabs wait, see `webTokenStorage`. */
const REFRESH_TIMEOUT_MS = 8_000;

/** Refresh slightly early so a token cannot expire in flight. */
const EXPIRY_MARGIN_MS = 30_000;

export function createAuthSession({
  userServiceUrl,
  storage,
  fetchImpl,
  now = Date.now,
}: AuthSessionDeps): AuthSession {
  const api = `${userServiceUrl}/api/v1`;
  const listeners = new Set<(reason: SessionEnd) => void>();
  let session: StoredSession | null = null;
  let refreshing: { from: string; result: Promise<StoredSession> } | null = null;
  const exclusively = <T>(work: () => Promise<T>): Promise<T> =>
    storage.exclusively ? storage.exclusively(work) : work();

  storage.onReplaced?.((value) => {
    if (!session) return false;
    let next: StoredSession | null = null;
    try {
      next = value === null ? null : parseStored(value);
    } catch (error) {
      logSilentFailure("authSession.replaced", error);
    }
    if (next?.user.id === session.user.id) {
      session = next;
      return true;
    }
    session = null;
    listeners.forEach((listener) => listener("signedOutElsewhere"));
    return false;
  });

  const parseTokens = (body: unknown): Tokens => {
    const record = asRecord(body);
    const expiresIn = record.expires_in;
    if (typeof expiresIn !== "number" || !Number.isFinite(expiresIn)) {
      throw new ApiError("invalid_response");
    }
    return {
      accessToken: stringField(record, "access_token"),
      refreshToken: stringField(record, "refresh_token"),
      expiresAt: now() + expiresIn * 1000,
    };
  };

  const save = async (next: StoredSession): Promise<void> => {
    session = next;
    try {
      await storage.write(JSON.stringify(next));
    } catch (error) {
      // Still signed in for this run; the next launch asks for a sign-in.
      logSilentFailure("authSession.write", error);
    }
  };

  const forget = async (everywhere = false): Promise<void> => {
    session = null;
    try {
      await storage.clear(everywhere);
    } catch (error) {
      logSilentFailure("authSession.clear", error);
    }
  };

  const expire = async (): Promise<never> => {
    await forget();
    listeners.forEach((listener) => listener("expired"));
    throw new ApiError("unauthorized", 401);
  };

  /**
   * An answer that gets lost leaves a token that is used up. The planned server
   * takes the same one again for 30 seconds, so the second try is made at once
   * and not whenever something is needed next. Today's server signs out instead.
   */
  const askTwice = async (refreshToken: string): Promise<unknown> => {
    const ask = (): Promise<unknown> =>
      requestJson(fetchImpl, `${api}/auth/refresh`, {
        body: { refresh_token: refreshToken },
        method: "POST",
        timeoutMs: REFRESH_TIMEOUT_MS,
      });
    try {
      return await ask();
    } catch (error) {
      const gotNoAnswer =
        error instanceof ApiError && (error.kind === "network" || error.kind === "timeout");
      if (!gotNoAnswer || session?.refreshToken !== refreshToken) throw error;
      return ask();
    }
  };

  /** A token is good for one answer, so whoever needs it shares the request. */
  let asked: { token: string; answer: Promise<unknown> } | null = null;
  const askForTokens = (refreshToken: string): Promise<unknown> => {
    if (asked?.token === refreshToken) return asked.answer;
    const answer = askTwice(refreshToken).finally(() => {
      if (asked?.token === refreshToken) asked = null;
    });
    asked = { answer, token: refreshToken };
    return answer;
  };

  /** Best effort. An expired token is turned away, and the session would live on. */
  const endOnServer = async (ending: Tokens): Promise<void> => {
    try {
      let { accessToken } = ending;
      if (ending.expiresAt - EXPIRY_MARGIN_MS <= now()) {
        accessToken = parseTokens(await askForTokens(ending.refreshToken)).accessToken;
      }
      await requestJson(fetchImpl, `${api}/auth/logout`, { method: "POST", accessToken });
    } catch (error) {
      logSilentFailure("authSession.logout", error);
    }
  };

  /** Same person, and the server has given out no newer tokens since. */
  const isStill = (from: StoredSession): boolean =>
    session?.user.id === from.user.id && session.refreshToken === from.refreshToken;

  const refresh = (from: StoredSession): Promise<StoredSession> => {
    if (refreshing?.from === from.refreshToken) return refreshing.result;
    const result = exclusively(async () => {
      if (!isStill(from)) {
        // Another tab was first, and has told this one.
        if (session?.user.id === from.user.id) return session;
        throw new ApiError("unauthorized", 401);
      }
      try {
        const tokens = parseTokens(await askForTokens(from.refreshToken));
        // Signed out while this was in flight: do not resurrect the session.
        if (!session || !isStill(from)) throw new ApiError("unauthorized", 401);
        const next = { ...tokens, user: session.user };
        await save(next);
        return next;
      } catch (error) {
        if (
          isStill(from) &&
          error instanceof ApiError &&
          error.kind === "unauthorized"
        ) {
          return await expire();
        }
        throw error;
      }
    }).finally(() => {
      if (refreshing?.from === from.refreshToken) refreshing = null;
    });
    refreshing = { from: from.refreshToken, result };
    return result;
  };

  const request: AuthSession["request"] = async (url, init = {}) => {
    let active = session;
    if (!active) throw new ApiError("unauthorized", 401);
    if (active.expiresAt - EXPIRY_MARGIN_MS <= now()) {
      active = await refresh(active);
    }
    try {
      return await requestJson(fetchImpl, url, {
        ...init,
        accessToken: active.accessToken,
      });
    } catch (error) {
      if (
        !(error instanceof ApiError) ||
        error.kind !== "unauthorized" ||
        isPasswordRefusal(error)
      ) {
        throw error;
      }
    }

    // A 401 is decided before the request is processed, so one retry is safe
    // even for a POST. Another request may already have refreshed.
    // If someone else has signed in meanwhile, this request is not theirs.
    if (session?.user.id !== active.user.id) {
      throw new ApiError("unauthorized", 401);
    }
    const retryWith =
      session.accessToken === active.accessToken
        ? await refresh(session)
        : session;
    try {
      return await requestJson(fetchImpl, url, {
        ...init,
        accessToken: retryWith.accessToken,
      });
    } catch (error) {
      if (
        session === retryWith &&
        error instanceof ApiError &&
        error.kind === "unauthorized" &&
        !isPasswordRefusal(error)
      ) {
        return await expire();
      }
      throw error;
    }
  };

  return {
    request,

    async restore() {
      try {
        const raw = await storage.read();
        session = raw ? parseStored(raw) : null;
      } catch (error) {
        logSilentFailure("authSession.read", error);
        session = null;
      }
      return session?.user ?? null;
    },

    async signIn(email, password, { keep } = {}) {
      const tokens = parseTokens(
        await requestJson(fetchImpl, `${api}/auth/login`, {
          method: "POST",
          body: { email, password },
        }),
      );
      // Not signed in until we know who this is: every later call needs the id.
      const user = parseUser(
        await requestJson(fetchImpl, `${api}/users/me`, {
          accessToken: tokens.accessToken,
        }),
      );
      if (keep !== undefined) storage.keep?.(keep);
      await save({ ...tokens, user });
      return user;
    },

    async refreshProfile() {
      const asker = session?.user;
      const user = parseUser(await request(`${api}/users/me`));
      return exclusively(async () => {
        if (!session || session.user.id !== asker?.id || user.id !== asker.id) {
          throw new ApiError("unauthorized", 401);
        }
        const isSame =
          user.email === session.user.email && user.displayName === session.user.displayName;
        if (!isSame) await save({ ...session, user });
        return user;
      });
    },

    async signOut() {
      const ending = session;
      // Nothing of ours is stored then, and what is there may be another tab's.
      if (!ending) return;
      const isRefreshing = asked?.token === ending.refreshToken;
      await forget(true);
      const ended = endOnServer(ending);
      // With a refresh already under way, that one is not waited for.
      if (!isRefreshing) await ended;
    },

    async renew() {
      if (session) await refresh(session);
    },

    currentUser: () => session?.user ?? null,

    onEnded(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** Map `UserResponse` from `GET /api/v1/users/me`. */
function parseUser(body: unknown): BackendUser {
  const record = asRecord(body);
  return {
    id: stringField(record, "user_id"),
    email: stringField(record, "email"),
    displayName: stringField(record, "display_name"),
  };
}

function parseStored(raw: string): StoredSession {
  const record = asRecord(JSON.parse(raw));
  const user = asRecord(record.user);
  if (typeof record.expiresAt !== "number") {
    throw new ApiError("invalid_response");
  }
  return {
    accessToken: stringField(record, "accessToken"),
    refreshToken: stringField(record, "refreshToken"),
    expiresAt: record.expiresAt,
    user: {
      id: stringField(user, "id"),
      email: stringField(user, "email"),
      displayName: stringField(user, "displayName"),
    },
  };
}
