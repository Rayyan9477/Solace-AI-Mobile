/**
 * signInValidation Tests — Phase 1 item 1.5 (real form validation).
 *
 * The rules live in one audited module because two layers depend on them:
 * SignInScreen renders the inline errors, and the AuthStack adapter refuses
 * to flip auth state. If they drifted, the adapter could authenticate input
 * the screen had already rejected — which is the defect this item fixes.
 */

import {
  EMPTY_EMAIL_MESSAGE,
  EMPTY_PASSWORD_MESSAGE,
  INVALID_EMAIL_MESSAGE,
  validateSignIn,
} from "./signInValidation";

describe("validateSignIn", () => {
  describe("email", () => {
    it("rejects an empty email", () => {
      const result = validateSignIn("", "correct-horse");
      expect(result.emailError).toBe(EMPTY_EMAIL_MESSAGE);
      expect(result.isValid).toBe(false);
    });

    it("rejects a whitespace-only email", () => {
      const result = validateSignIn("   ", "correct-horse");
      expect(result.emailError).toBe(EMPTY_EMAIL_MESSAGE);
      expect(result.isValid).toBe(false);
    });

    it.each([
      "not-an-email",
      "user@",
      "@example.com",
      "user@example",
      "us er@example.com",
      "user@exam ple.com",
      "user@@example.com",
      "user@example.c",
    ])("rejects the malformed email %p", (email) => {
      const result = validateSignIn(email, "correct-horse");
      expect(result.emailError).toBe(INVALID_EMAIL_MESSAGE);
      expect(result.isValid).toBe(false);
    });

    it.each([
      "a@b.com",
      "someone@example.co.uk",
      "first.last+tag@example.org",
    ])("accepts the well-formed email %p", (email) => {
      const result = validateSignIn(email, "correct-horse");
      expect(result.emailError).toBeUndefined();
      expect(result.isValid).toBe(true);
    });

    it("ignores surrounding whitespace when validating the email", () => {
      const result = validateSignIn("  a@b.com  ", "correct-horse");
      expect(result.emailError).toBeUndefined();
      expect(result.isValid).toBe(true);
    });
  });

  describe("password", () => {
    it("rejects an empty password", () => {
      const result = validateSignIn("a@b.com", "");
      expect(result.passwordError).toBe(EMPTY_PASSWORD_MESSAGE);
      expect(result.isValid).toBe(false);
    });

    it("rejects a whitespace-only password", () => {
      const result = validateSignIn("a@b.com", "    ");
      expect(result.passwordError).toBe(EMPTY_PASSWORD_MESSAGE);
      expect(result.isValid).toBe(false);
    });

    it("imposes no strength rule — sign-in must accept whatever sign-up allowed", () => {
      const result = validateSignIn("a@b.com", "a");
      expect(result.passwordError).toBeUndefined();
      expect(result.isValid).toBe(true);
    });
  });

  describe("both fields", () => {
    it("reports both errors at once so the form is fixed in a single pass", () => {
      const result = validateSignIn("", "");
      expect(result.emailError).toBe(EMPTY_EMAIL_MESSAGE);
      expect(result.passwordError).toBe(EMPTY_PASSWORD_MESSAGE);
      expect(result.isValid).toBe(false);
    });

    it("accepts a valid pair with no errors attached", () => {
      expect(validateSignIn("someone@example.com", "s3cr3t!")).toEqual({
        isValid: true,
      });
    });
  });
});
