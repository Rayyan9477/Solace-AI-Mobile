/**
 * SignInScreen Tests — prototype v4.2 #02 (Sprint 7).
 * 12 tests covering render, inputs, interactions, loading, and error states.
 */

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";

import { SignInScreen } from "./SignInScreen";
import {
  EMPTY_EMAIL_MESSAGE,
  EMPTY_PASSWORD_MESSAGE,
  INVALID_EMAIL_MESSAGE,
} from "./signInValidation";

// Helpers ─────────────────────────────────────────────────────────────────────

const mockOnBack = jest.fn();
const mockOnSignIn = jest.fn();
const mockOnForgotPassword = jest.fn();
const mockOnSignUp = jest.fn();

const defaultProps = {
  onBack: mockOnBack,
  onSignIn: mockOnSignIn,
  onForgotPassword: mockOnForgotPassword,
  onSignUp: mockOnSignUp,
};

beforeEach(() => {
  jest.clearAllMocks();
});

// 1 ── render + snapshot ───────────────────────────────────────────────────────

it("renders and matches snapshot", () => {
  const { getByTestId, toJSON } = render(<SignInScreen {...defaultProps} />);
  expect(getByTestId("sign-in-screen")).toBeTruthy();
  expect(toJSON()).toMatchSnapshot();
});

// 2 ── headline ────────────────────────────────────────────────────────────────

it("shows 'Welcome back' headline", () => {
  const { getByText } = render(<SignInScreen {...defaultProps} />);
  expect(getByText(/Welcome back/i)).toBeTruthy();
});

// 3 ── email + password inputs ─────────────────────────────────────────────────

it("renders email and password GlassInputs", () => {
  const { getByTestId } = render(<SignInScreen {...defaultProps} />);
  // GlassInput exposes wrapper testID + ${testID}-input on the inner TextInput
  expect(getByTestId("email")).toBeTruthy();
  expect(getByTestId("password")).toBeTruthy();
  expect(getByTestId("email-input")).toBeTruthy();
  expect(getByTestId("password-input")).toBeTruthy();
});

// 4 ── email onChangeText ──────────────────────────────────────────────────────

it("fires onChangeText for email input", () => {
  const { getByTestId } = render(<SignInScreen {...defaultProps} />);
  // GlassInput wraps TextInput at testID="${testID}-input"
  const emailField = getByTestId("email-input");
  fireEvent.changeText(emailField, "user@test.com");
  expect(emailField.props.value).toBe("user@test.com");
});

// 5 ── password onChangeText ───────────────────────────────────────────────────

it("fires onChangeText for password input", () => {
  const { getByTestId } = render(<SignInScreen {...defaultProps} />);
  const passField = getByTestId("password-input");
  fireEvent.changeText(passField, "s3cr3t!");
  expect(passField.props.value).toBe("s3cr3t!");
});

// 6 ── Sign In button calls onSignIn(email, password) ─────────────────────────

it("calls onSignIn with current email and password on press", () => {
  const { getByTestId } = render(<SignInScreen {...defaultProps} />);
  fireEvent.changeText(getByTestId("email-input"), "a@b.com");
  fireEvent.changeText(getByTestId("password-input"), "pass123");
  fireEvent.press(getByTestId("sign-in-button"));
  expect(mockOnSignIn).toHaveBeenCalledWith("a@b.com", "pass123");
});

// 7 ── forgot password ─────────────────────────────────────────────────────────

it("calls onForgotPassword when forgot-password link is pressed", () => {
  const { getByTestId } = render(<SignInScreen {...defaultProps} />);
  fireEvent.press(getByTestId("forgot-password-link"));
  expect(mockOnForgotPassword).toHaveBeenCalledTimes(1);
});

// 8 ── sign up ─────────────────────────────────────────────────────────────────

it("calls onSignUp when Sign Up link is pressed", () => {
  const { getByTestId } = render(<SignInScreen {...defaultProps} />);
  fireEvent.press(getByTestId("sign-up-link"));
  expect(mockOnSignUp).toHaveBeenCalledTimes(1);
});

// 9 ── back button ─────────────────────────────────────────────────────────────

it("calls onBack when back button is pressed", () => {
  const { getByTestId } = render(<SignInScreen {...defaultProps} />);
  fireEvent.press(getByTestId("back-button"));
  expect(mockOnBack).toHaveBeenCalledTimes(1);
});

// 10 ── social buttons ─────────────────────────────────────────────────────────

it("renders google, apple, and github SocialButtons", () => {
  const { getByTestId } = render(<SignInScreen {...defaultProps} />);
  expect(getByTestId("social-google")).toBeTruthy();
  expect(getByTestId("social-apple")).toBeTruthy();
  expect(getByTestId("social-github")).toBeTruthy();
});

// 11 ── loading state ─────────────────────────────────────────────────────────

it("marks sign-in button as disabled in accessibilityState when loading=true", () => {
  const { getByTestId } = render(
    <SignInScreen {...defaultProps} loading={true} />,
  );
  const btn = getByTestId("sign-in-button");
  // Button passes accessibilityState={{ disabled: true, busy: true }} to Pressable
  expect(btn.props.accessibilityState?.disabled).toBe(true);
});

// 12 ── error message ─────────────────────────────────────────────────────────

it("renders errorMessage when provided", () => {
  const { getByTestId, getByText } = render(
    <SignInScreen {...defaultProps} errorMessage="Invalid credentials" />,
  );
  expect(getByTestId("error-message")).toBeTruthy();
  expect(getByText("Invalid credentials")).toBeTruthy();
});

// 13+ ── form validation (Phase 1 item 1.5) ────────────────────────────────────
//
// Before this item the CTA was live on an empty form and the screen handed
// blank credentials to the adapter, which authenticated unconditionally.

describe("form validation", () => {
  /** Fill both fields with a pair the validator accepts. */
  function fillValidCredentials(getByTestId: (id: string) => { props: Record<string, unknown> }): void {
    fireEvent.changeText(getByTestId("email-input"), "someone@example.com");
    fireEvent.changeText(getByTestId("password-input"), "s3cr3t!");
  }

  describe("CTA gating", () => {
    it("disables the Sign In CTA while both fields are empty", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      expect(
        getByTestId("sign-in-button").props.accessibilityState?.disabled,
      ).toBe(true);
    });

    it("keeps the Sign In CTA disabled while the email is malformed", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "not-an-email");
      fireEvent.changeText(getByTestId("password-input"), "s3cr3t!");
      expect(
        getByTestId("sign-in-button").props.accessibilityState?.disabled,
      ).toBe(true);
    });

    it("keeps the Sign In CTA disabled while the password is blank", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "someone@example.com");
      expect(
        getByTestId("sign-in-button").props.accessibilityState?.disabled,
      ).toBe(true);
    });

    it("enables the Sign In CTA only after both fields become valid", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      expect(
        getByTestId("sign-in-button").props.accessibilityState?.disabled,
      ).toBe(true);
      fillValidCredentials(getByTestId);
      expect(
        getByTestId("sign-in-button").props.accessibilityState?.disabled,
      ).toBe(false);
    });

    it("does not call onSignIn when the form is empty", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.press(getByTestId("sign-in-button"));
      expect(mockOnSignIn).not.toHaveBeenCalled();
    });

    it("does not call onSignIn when the email is malformed", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "not-an-email");
      fireEvent.changeText(getByTestId("password-input"), "s3cr3t!");
      fireEvent.press(getByTestId("sign-in-button"));
      expect(mockOnSignIn).not.toHaveBeenCalled();
    });

    it("trims the email before handing it to onSignIn", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "  someone@example.com  ");
      fireEvent.changeText(getByTestId("password-input"), "s3cr3t!");
      fireEvent.press(getByTestId("sign-in-button"));
      expect(mockOnSignIn).toHaveBeenCalledWith("someone@example.com", "s3cr3t!");
    });
  });

  describe("inline field errors", () => {
    it("stays quiet until a field is touched, then reports it", () => {
      const { getByTestId, queryByTestId } = render(<SignInScreen {...defaultProps} />);
      // An untouched empty form is invalid, but shouting at a user who has
      // not started typing is hostile — the disabled CTA carries the message.
      expect(queryByTestId("email-error")).toBeNull();
      expect(queryByTestId("password-error")).toBeNull();
      fireEvent.changeText(getByTestId("email-input"), "not-an-email");
      expect(queryByTestId("email-error")).not.toBeNull();
    });

    it("shows an inline email error once an invalid address is typed", () => {
      const { getByTestId, getByText } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "not-an-email");
      expect(getByTestId("email-error")).toBeTruthy();
      expect(getByText(INVALID_EMAIL_MESSAGE)).toBeTruthy();
    });

    it("shows an inline email error when the address is typed then cleared", () => {
      const { getByTestId, getByText } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "a@b.com");
      fireEvent.changeText(getByTestId("email-input"), "");
      expect(getByText(EMPTY_EMAIL_MESSAGE)).toBeTruthy();
    });

    it("shows an inline password error when the password is typed then cleared", () => {
      const { getByTestId, getByText } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("password-input"), "s3cr3t!");
      fireEvent.changeText(getByTestId("password-input"), "");
      expect(getByTestId("password-error")).toBeTruthy();
      expect(getByText(EMPTY_PASSWORD_MESSAGE)).toBeTruthy();
    });

    it("clears the inline email error once the address becomes valid", () => {
      const { getByTestId, queryByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "not-an-email");
      expect(queryByTestId("email-error")).not.toBeNull();
      fireEvent.changeText(getByTestId("email-input"), "someone@example.com");
      expect(queryByTestId("email-error")).toBeNull();
    });

    it("does not leak the password error onto the untouched email field", () => {
      const { getByTestId, queryByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("password-input"), "s3cr3t!");
      fireEvent.changeText(getByTestId("password-input"), "");
      expect(queryByTestId("password-error")).not.toBeNull();
      expect(queryByTestId("email-error")).toBeNull();
    });
  });

  describe("accessibility of the errors", () => {
    it("announces the email error with an alert role", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "not-an-email");
      expect(getByTestId("email-error").props.accessibilityRole).toBe("alert");
    });

    it("associates the email error with the email field via its label", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "not-an-email");
      expect(getByTestId("email-input").props.accessibilityLabel).toBe(
        `Email address, ${INVALID_EMAIL_MESSAGE}`,
      );
    });

    it("associates the password error with the password field via its label", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("password-input"), "s3cr3t!");
      fireEvent.changeText(getByTestId("password-input"), "");
      expect(getByTestId("password-input").props.accessibilityLabel).toBe(
        `Password, ${EMPTY_PASSWORD_MESSAGE}`,
      );
    });

    it("restores the plain field label once the field becomes valid again", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      fireEvent.changeText(getByTestId("email-input"), "not-an-email");
      expect(getByTestId("email-input").props.accessibilityLabel).toBe(
        `Email address, ${INVALID_EMAIL_MESSAGE}`,
      );
      fillValidCredentials(getByTestId);
      expect(getByTestId("email-input").props.accessibilityLabel).toBe("Email address");
      expect(getByTestId("password-input").props.accessibilityLabel).toBe("Password");
    });

    it("explains via accessibilityHint why the disabled CTA cannot be used, and drops the hint once it can", () => {
      const { getByTestId } = render(<SignInScreen {...defaultProps} />);
      expect(getByTestId("sign-in-button").props.accessibilityHint).toBe(
        "Enter your email address and password to enable sign in",
      );
      fillValidCredentials(getByTestId);
      expect(getByTestId("sign-in-button").props.accessibilityHint).toBeUndefined();
    });
  });
});
