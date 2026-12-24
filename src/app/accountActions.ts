/**
 * Account steps that work without being signed in: email links and forgotten
 * passwords. Each says what happened in words, never a code.
 */
import { ApiError, describeWait, getBackend, type RemoteBackend } from "../shared/services/backend";
import { logSilentFailure } from "../shared/utils/logSilentFailure";

export type ActionResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly message: string;
      /** The emailed link can never work again; a new one is needed. */
      readonly linkIsDead?: boolean;
    };

const LINK_IS_DEAD = "This link has expired or was already used.";

const DEMO_HAS_NO_ACCOUNTS =
  "This is the demo. It has no accounts, so there is nothing to send or change.";

/** Problems that can happen to any request. */
export function describeServiceFailure(error: unknown): string {
  switch (error instanceof ApiError ? error.kind : undefined) {
    case "network":
    case "timeout":
      return "We can't reach Solace right now. Check your connection and try again.";
    case "rate_limited":
      return `Too many attempts. Please wait ${describeWait(error as ApiError, "a few minutes")} and try again.`;
    default:
      return "Something went wrong on our side. Please try again in a little while.";
  }
}

async function run(
  name: string,
  action: (backend: RemoteBackend) => Promise<void>,
  describe: (error: ApiError) => string | undefined = () => undefined,
): Promise<ActionResult> {
  const backend = getBackend();
  if (backend.mode !== "remote") return { message: DEMO_HAS_NO_ACCOUNTS, ok: false };
  try {
    await action(backend);
    return { ok: true };
  } catch (error) {
    logSilentFailure(name, error);
    const specific = error instanceof ApiError ? describe(error) : undefined;
    return {
      linkIsDead: specific === LINK_IS_DEAD,
      message: specific ?? describeServiceFailure(error),
      ok: false,
    };
  }
}

const isBadRequest = ({ status }: ApiError): boolean => status === 400 || status === 422;

export const resendVerification = (email: string): Promise<ActionResult> =>
  run("account.resendVerification", ({ account }) => account.resendVerification(email));

export const verifyEmail = (token: string, userId?: string): Promise<ActionResult> =>
  run(
    "account.verifyEmail",
    ({ account }) => account.verifyEmail(token, userId),
    (error) => (isBadRequest(error) ? LINK_IS_DEAD : undefined),
  );

export const requestPasswordReset = (email: string): Promise<ActionResult> =>
  run(
    "account.requestPasswordReset",
    ({ account }) => account.requestPasswordReset(email),
    // Until the backend offers it, promising an email would be a lie.
    (error) =>
      error.status === 404 || error.status === 405
        ? "Resetting a password isn't available yet. Please contact the person who invited you to the pilot."
        : undefined,
  );

export const resetPassword = (token: string, password: string): Promise<ActionResult> =>
  run(
    "account.resetPassword",
    ({ account }) => account.resetPassword(token, password),
    (error) => (isBadRequest(error) ? LINK_IS_DEAD : undefined),
  );
