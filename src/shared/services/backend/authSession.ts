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

export interface AuthSession {
  /** Load the saved session. Local only, so it is safe to call offline. */
  restore(): Promise<BackendUser | null>;
  signIn(email: string, password: string): Promise<BackendUser>;
  /** Re-read `/users/me`, which also proves the session is still valid. */
  refreshProfile(): Promise<BackendUser>;
  /** Always signs out locally; telling the server is best effort. */
  signOut(): Promise<void>;
  /** Make an authenticated request, refreshing the token when needed. */
  request(url: string, init?: Omit<JsonRequest, "accessToken">): Promise<unknown>;
  /** Replaces the tokens now, for a change that the old ones do not show. */
  renew(): Promise<void>;
  currentUser(): BackendUser | null;
  /** Called when the server ends the session (never for a user sign-out). */
  onExpired(listener: () => void): () => void;
}

export interface AuthSessionDeps {
  readonly userServiceUrl: string;
  readonly storage: TokenStorage;
  readonly fetchImpl: FetchLike;
  readonly now?: () => number;
}

/** These 401s are about the password just typed, not about the session. */
const PASSWORD_REFUSALS = new Set(["INVALID_CREDENTIALS", "INVALID_PASSWORD"]);

const isPasswordRefusal = (error: ApiError): boolean =>
  error.code !== undefined && PASSWORD_REFUSALS.has(error.code);

/** Refresh slightly early so a token cannot expire in flight. */
const EXPIRY_MARGIN_MS = 30_000;

export function createAuthSession({
  userServiceUrl,
  storage,
  fetchImpl,
  now = Date.now,
}: AuthSessionDeps): AuthSession {
  const api = `${userServiceUrl}/api/v1`;
  const listeners = new Set<() => void>();
  let session: StoredSession | null = null;
  let refreshing: Promise<StoredSession> | null = null;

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

  const forget = async (): Promise<void> => {
    session = null;
    try {
      await storage.clear();
    } catch (error) {
      logSilentFailure("authSession.clear", error);
    }
  };

  const expire = async (): Promise<never> => {
    await forget();
    listeners.forEach((listener) => listener());
    throw new ApiError("unauthorized", 401);
  };

  const refresh = (from: StoredSession): Promise<StoredSession> => {
    refreshing ??= (async () => {
      try {
        const tokens = parseTokens(
          await requestJson(fetchImpl, `${api}/auth/refresh`, {
            method: "POST",
            body: { refresh_token: from.refreshToken },
          }),
        );
        // Signed out while this was in flight: do not resurrect the session.
        if (session !== from) throw new ApiError("unauthorized", 401);
        const next = { ...tokens, user: from.user };
        await save(next);
        return next;
      } catch (error) {
        if (
          session === from &&
          error instanceof ApiError &&
          error.kind === "unauthorized"
        ) {
          return await expire();
        }
        throw error;
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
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

    async signIn(email, password) {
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
      await save({ ...tokens, user });
      return user;
    },

    async refreshProfile() {
      const user = parseUser(await request(`${api}/users/me`));
      if (session) await save({ ...session, user });
      return user;
    },

    async signOut() {
      const ending = session;
      await forget();
      if (!ending) return;
      try {
        await requestJson(fetchImpl, `${api}/auth/logout`, {
          method: "POST",
          accessToken: ending.accessToken,
        });
      } catch (error) {
        logSilentFailure("authSession.logout", error);
      }
    },

    async renew() {
      if (session) await refresh(session);
    },

    currentUser: () => session?.user ?? null,

    onExpired(listener) {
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
