/**
 * Sign-in form validation — Phase 1 item 1.5.
 *
 * One audited source of truth for the sign-in rules, shared by the screen
 * (which renders the inline errors) and by the AuthStack adapter (which
 * refuses to flip auth state). Keeping them on the same module is what stops
 * the adapter from authenticating input the screen has already rejected.
 *
 * Deliberately permissive on the password: sign-in must accept whatever
 * sign-up allowed, so the only rule is "not blank". Strength rules belong on
 * the registration form, never on the door the user is already behind.
 */

/** Shown when the email field is blank. */
export const EMPTY_EMAIL_MESSAGE = "Enter your email address";

/** Shown when the email field is filled but not a plausible address. */
export const INVALID_EMAIL_MESSAGE = "Enter a valid email address";

/** Shown when the password field is blank. */
export const EMPTY_PASSWORD_MESSAGE = "Enter your password";

/**
 * Pragmatic address shape: `local@domain.tld`, no whitespace, no second `@`,
 * TLD of at least two characters.
 *
 * Deliberately NOT RFC 5322 — a regex that accepts every legal address also
 * accepts almost every typo, and the authoritative check is the delivery of
 * the magic link in Phase 4. This exists to catch fat-finger mistakes before
 * the round trip, so it optimises for being readable by a reviewer.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** What is wrong with an email address, if anything. */
export function emailProblem(email: string): string | undefined {
  const trimmed = email.trim();
  if (trimmed.length === 0) return EMPTY_EMAIL_MESSAGE;
  return EMAIL_PATTERN.test(trimmed) ? undefined : INVALID_EMAIL_MESSAGE;
}

/** Outcome of validating the sign-in form. */
export interface SignInValidationResult {
  /** Inline message for the email field; absent when the field is fine. */
  emailError?: string;
  /** Inline message for the password field; absent when the field is fine. */
  passwordError?: string;
  /** True only when both fields pass. */
  isValid: boolean;
}

/**
 * Validate the sign-in form.
 *
 * Both fields are reported in one pass so the user can fix everything at
 * once instead of playing whack-a-mole with a single error at a time.
 *
 * @param email - Raw email input; surrounding whitespace is ignored.
 * @param password - Raw password input; only checked for being non-blank.
 * @returns Per-field messages plus an overall `isValid` flag.
 */
export function validateSignIn(
  email: string,
  password: string,
): SignInValidationResult {
  const emailError = emailProblem(email);

  const passwordError =
    password.trim().length === 0 ? EMPTY_PASSWORD_MESSAGE : undefined;

  return {
    ...(emailError ? { emailError } : {}),
    ...(passwordError ? { passwordError } : {}),
    isValid: emailError === undefined && passwordError === undefined,
  };
}
