/**
 * Accounts: signing up, email links, passwords, consent and deletion.
 *
 * @description The backend is changing these endpoints (its plan calls the new
 *   shape IF-17). Every call here works with the service as it is today and as
 *   planned, so neither side has to be deployed first. Comments marked "today"
 *   say what can go once the new one is live.
 *
 * @module shared/services/backend
 */
import type { AuthSession, BackendUser } from "./authSession";
import {
  ApiError,
  asRecord,
  requestJson,
  stringField,
  type FetchLike,
} from "./http";

/** What someone has to agree to before their first conversation. */
export const REQUIRED_CONSENTS = [
  "terms_of_service",
  "privacy_policy",
  "data_processing",
  "ai_companion_disclosure",
] as const;

/** Asked separately, and free to refuse. */
export const CRISIS_CONTACT_CONSENT = "crisis_contact";

/** Has to match the backend's `USER_SERVICE_CONSENT_DOCUMENT_VERSION`. */
export const CONSENT_VERSION = "1.0";

export interface NewAccount {
  readonly displayName: string;
  readonly email: string;
  readonly password: string;
}

export interface AccountApi {
  /**
   * Asks for an account. Success does not mean one was created: the backend
   * will answer the same way when the address is already in use, so that
   * nobody can find out who has an account.
   *
   * @returns whether signing in can work now. If not, the inbox has the next
   *   step, and trying anyway would make the link in it useless.
   */
  register(account: NewAccount): Promise<boolean>;
  resendVerification(email: string): Promise<void>;
  /** @param userId - part of the emailed link in some backend versions */
  verifyEmail(token: string, userId?: string): Promise<void>;
  /** Fails with status 404 until the backend offers password reset. */
  requestPasswordReset(email: string): Promise<void>;
  resetPassword(token: string, newPassword: string): Promise<void>;
  /** Resolves to whether this device is still signed in afterwards. */
  changePassword(current: string, next: string): Promise<boolean>;
  updateDisplayName(displayName: string): Promise<BackendUser>;
  hasRequiredConsents(): Promise<boolean>;
  recordConsents(choices: { crisisContact: boolean }): Promise<void>;
  /** Deletes the account on the server, after checking the password. */
  deleteAccount(password: string): Promise<void>;
}

const isStatus = (error: unknown, ...statuses: number[]): boolean =>
  error instanceof ApiError &&
  error.status !== undefined &&
  statuses.includes(error.status);

export function createAccountApi({
  userServiceUrl,
  auth,
  fetchImpl,
}: {
  userServiceUrl: string;
  auth: AuthSession;
  fetchImpl: FetchLike;
}): AccountApi {
  const api = `${userServiceUrl}/api/v1`;
  const post = (path: string, body: unknown): Promise<unknown> =>
    requestJson(fetchImpl, `${api}${path}`, { body, method: "POST" });

  const recordConsent = async (consentType: string, granted: boolean): Promise<void> => {
    try {
      await auth.request(`${api}/users/me/consent`, {
        body: { consent_type: consentType, granted, version: CONSENT_VERSION },
        method: "POST",
      });
    } catch (error) {
      // Today the service does not know these two types and refuses them. It
      // does not require them either.
      const isNewType =
        consentType === "ai_companion_disclosure" ||
        consentType === CRISIS_CONTACT_CONSENT;
      if (isNewType && isStatus(error, 400, 422)) return;
      throw error;
    }
  };

  return {
    async register({ displayName, email, password }) {
      try {
        const created = await post("/auth/register", {
          display_name: displayName,
          email,
          password,
        });
        // Only the version that opens accounts at once says whose it is.
        return typeof (created as { user_id?: unknown } | undefined)?.user_id === "string";
      } catch (error) {
        // Today an address in use gets a 409. Treated like any other answer,
        // so the app does not give away what the backend is about to hide.
        if (!isStatus(error, 409)) throw error;
        // It may be their own, with this very password.
        return true;
      }
    },

    async resendVerification(email) {
      await post("/auth/resend-verification", { email });
    },

    async verifyEmail(token, userId) {
      // Today both values are read from the query; the new version reads the
      // body, and keeps accepting the query.
      const query = userId
        ? `?user_id=${encodeURIComponent(userId)}&token=${encodeURIComponent(token)}`
        : "";
      await post(`/auth/verify-email${query}`, {
        token,
        ...(userId ? { user_id: userId } : {}),
      });
    },

    async requestPasswordReset(email) {
      await post("/auth/password/forgot", { email });
    },

    async resetPassword(token, newPassword) {
      await post("/auth/password/reset", { new_password: newPassword, token });
    },

    async changePassword(current, next) {
      const user = auth.currentUser();
      if (!user) throw new ApiError("unauthorized", 401);
      const change = (): Promise<unknown> =>
        auth.request(`${api}/users/me/password`, {
          body: { current_password: current, new_password: next },
          method: "POST",
        });
      let isHalfDone = false;
      try {
        await change().catch((error: unknown) => {
          // Changed, but not every device is signed out: asking again does that.
          if (!isStatus(error, 503)) throw error;
          isHalfDone = true;
          return change();
        });
      } catch (error) {
        // After a 503 the second answer may refuse the old password only
        // because the first try had already changed it.
        const isUnclear =
          isHalfDone ||
          (error instanceof ApiError && (error.kind === "network" || error.kind === "timeout"));
        // Then only signing in tells whether it was changed.
        const isChanged =
          isUnclear &&
          (await auth.signIn(user.email, next).then(() => true, () => false));
        if (isChanged) return true;
        throw error;
      }
      // The server ends every session, this one included.
      try {
        await auth.signIn(user.email, next);
        return true;
      } catch {
        // The password did change. Only signing in again did not work out.
        await auth.signOut();
        return false;
      }
    },

    async updateDisplayName(displayName) {
      await auth.request(`${api}/users/me`, {
        body: { display_name: displayName },
        method: "PUT",
      });
      return auth.refreshProfile();
    },

    async hasRequiredConsents() {
      const records = await auth.request(`${api}/users/me/consent`);
      if (!Array.isArray(records)) throw new ApiError("invalid_response");
      // Every change adds a record, so only the latest of each type counts.
      const latest = new Map<string, { at: number; accepted: boolean }>();
      for (const entry of records) {
        const record = asRecord(entry);
        const type = stringField(record, "consent_type");
        const at = Date.parse(stringField(record, "granted_at"));
        const accepted =
          record.granted === true && record.version === CONSENT_VERSION;
        const known = latest.get(type);
        // On a tie the refusal wins, as it does on the server.
        if (!known || at > known.at || (at === known.at && !accepted)) {
          latest.set(type, { accepted, at });
        }
      }
      return REQUIRED_CONSENTS.every((type) => latest.get(type)?.accepted === true);
    },

    async recordConsents({ crisisContact }) {
      for (const type of REQUIRED_CONSENTS) await recordConsent(type, true);
      await recordConsent(CRISIS_CONTACT_CONSENT, crisisContact);
      // Tokens say whether consent was given, so this one is out of date.
      await auth.renew();
    },

    async deleteAccount(password) {
      const user = auth.currentUser();
      if (!user) throw new ApiError("unauthorized", 401);
      let reauthToken: string | undefined;
      try {
        const body = await auth.request(`${api}/auth/reauth`, {
          body: { password, purpose: "account_delete" },
          method: "POST",
        });
        reauthToken = stringField(asRecord(body), "reauth_token");
      } catch (error) {
        if (!isStatus(error, 404, 405)) throw error;
        // Today there is no such endpoint, and the service would delete the
        // account without asking. Signing in again proves the password.
        await auth.signIn(user.email, password);
      }
      await auth.request(`${api}/users/me`, {
        headers: reauthToken ? { "X-Reauth-Token": reauthToken } : undefined,
        method: "DELETE",
      });
    },
  };
}
