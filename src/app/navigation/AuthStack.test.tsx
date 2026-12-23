/**
 * AuthStack adapter tests — Phase 1 item 1.5 (real form validation).
 *
 * The defect: `SignInRoute` discarded both arguments and called `signIn()`
 * unconditionally, so tapping Sign In with two blank fields authenticated
 * the user. The adapter owns the auth-state transition, so it is the layer
 * that has to refuse.
 *
 * SignInScreen is mocked to a probe here on purpose: the real screen now
 * disables its CTA while the form is invalid, so it can never hand the
 * adapter junk — which would make the adapter's own guard untestable
 * through the UI. Driving `onSignIn` directly proves the guard holds
 * independently of whatever the screen decides to render. The screen's own
 * validation is covered in
 * `src/features/auth/screens/SignInScreen.test.tsx`.
 *
 * Route coverage for the Splash entry point lives in
 * `src/app/navigation/__tests__/AuthStack.test.tsx`.
 */

import React from "react";
import { act, render, fireEvent } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";

import { AuthStack } from "./AuthStack";
import { useAuth } from "../AuthContext";

/** Credentials the probe hands to `onSignIn`; mutated per test. */
const mockCredentials = { email: "", password: "" };

/** The props the adapter last handed to the screen. */
const mockScreenProps: { current: Record<string, any> } = { current: {} };

jest.mock("../../features/auth/screens/SignInScreen", () => {
  const ReactModule = require("react");
  const { Text, TouchableOpacity } = require("react-native");
  return {
    SignInScreen: (props: {
      onSignIn: (email: string, password: string) => void;
    }) => {
      const { onSignIn } = props;
      mockScreenProps.current = props;
      return ReactModule.createElement(
        TouchableOpacity,
        {
          testID: "probe-submit",
          onPress: () =>
            onSignIn(mockCredentials.email, mockCredentials.password),
        },
        ReactModule.createElement(Text, null, "probe submit"),
      );
    },
  };
});

const mockSignIn = jest.fn();
const mockUseAuth = useAuth as unknown as jest.Mock;

/** Mount AuthStack directly on the SignIn route. */
function renderSignInRoute() {
  return render(
    <NavigationContainer
      initialState={{
        index: 0,
        routes: [{ name: "SignIn" }],
      }}
    >
      <AuthStack />
    </NavigationContainer>,
  );
}

/** Press the probe with the given credentials. */
async function submit(email: string, password: string): Promise<void> {
  mockCredentials.email = email;
  mockCredentials.password = password;
  const { getByTestId } = renderSignInRoute();
  await act(async () => {
    fireEvent.press(getByTestId("probe-submit"));
  });
}

beforeEach(() => {
  mockSignIn.mockReset().mockResolvedValue({ ok: true });
  mockUseAuth.mockReturnValue(authWith({}));
});

/** The auth context value, in demo mode unless overridden. */
function authWith(overrides: Record<string, unknown>) {
  return {
    isAuthenticated: false,
    hasCompletedOnboarding: false,
    isLoading: false,
    mode: "demo",
    user: null,
    sessionExpired: false,
    signIn: mockSignIn,
    signOut: jest.fn(),
    completeOnboarding: jest.fn(),
    ...overrides,
  };
}

describe("AuthStack › SignInRoute", () => {
  it("mounts the sign-in route", () => {
    const { getByTestId } = renderSignInRoute();
    expect(getByTestId("probe-submit")).toBeTruthy();
  });

  it("does not authenticate when both fields are empty", async () => {
    await submit("", "");
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("does not authenticate when both fields are whitespace", async () => {
    await submit("   ", "   ");
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("does not authenticate when the email is malformed", async () => {
    await submit("not-an-email", "s3cr3t!");
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("does not authenticate when the password is blank", async () => {
    await submit("someone@example.com", "");
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("authenticates once, and only once, on a valid pair", async () => {
    await submit("someone@example.com", "s3cr3t!");
    expect(mockSignIn).toHaveBeenCalledTimes(1);
    expect(mockSignIn).toHaveBeenCalledWith({
      email: "someone@example.com",
      password: "s3cr3t!",
    });
  });

  it("shows why sign-in failed and lets the user try again", async () => {
    mockSignIn.mockResolvedValue({ ok: false, message: "No match." });
    await submit("someone@example.com", "wrong");
    expect(mockScreenProps.current).toMatchObject({
      errorMessage: "No match.",
      loading: false,
    });
  });

  it("labels demo mode, and only demo mode", () => {
    renderSignInRoute();
    expect(mockScreenProps.current.notice).toMatch(/demo mode/i);
    mockUseAuth.mockReturnValue(authWith({ mode: "remote" }));
    renderSignInRoute();
    expect(mockScreenProps.current.notice).toBeUndefined();
  });

  it("lands on sign-in with an explanation when the session expired", () => {
    mockUseAuth.mockReturnValue(
      authWith({ mode: "remote", sessionExpired: true }),
    );
    const { getByTestId } = render(
      <NavigationContainer>
        <AuthStack />
      </NavigationContainer>,
    );
    expect(getByTestId("probe-submit")).toBeTruthy();
    expect(mockScreenProps.current.notice).toMatch(/signed out/i);
    // There is no previous screen here; Back must still do something.
    expect(() => act(() => mockScreenProps.current.onBack())).not.toThrow();
  });
});
