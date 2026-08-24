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
import { render, fireEvent } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";

import { AuthStack } from "./AuthStack";
import { useAuth } from "../AuthContext";

/** Credentials the probe hands to `onSignIn`; mutated per test. */
const mockCredentials = { email: "", password: "" };

jest.mock("../../features/auth/screens/SignInScreen", () => {
  const ReactModule = require("react");
  const { Text, TouchableOpacity } = require("react-native");
  return {
    SignInScreen: ({
      onSignIn,
    }: {
      onSignIn: (email: string, password: string) => void;
    }) =>
      ReactModule.createElement(
        TouchableOpacity,
        {
          testID: "probe-submit",
          onPress: () =>
            onSignIn(mockCredentials.email, mockCredentials.password),
        },
        ReactModule.createElement(Text, null, "probe submit"),
      ),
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
function submit(email: string, password: string): void {
  mockCredentials.email = email;
  mockCredentials.password = password;
  const { getByTestId } = renderSignInRoute();
  fireEvent.press(getByTestId("probe-submit"));
}

beforeEach(() => {
  mockSignIn.mockClear();
  mockUseAuth.mockReturnValue({
    isAuthenticated: false,
    hasCompletedOnboarding: false,
    isLoading: false,
    signIn: mockSignIn,
    signOut: jest.fn(),
    completeOnboarding: jest.fn(),
  });
});

describe("AuthStack › SignInRoute", () => {
  it("mounts the sign-in route", () => {
    const { getByTestId } = renderSignInRoute();
    expect(getByTestId("probe-submit")).toBeTruthy();
  });

  it("does not authenticate when both fields are empty", () => {
    submit("", "");
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("does not authenticate when both fields are whitespace", () => {
    submit("   ", "   ");
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("does not authenticate when the email is malformed", () => {
    submit("not-an-email", "s3cr3t!");
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("does not authenticate when the password is blank", () => {
    submit("someone@example.com", "");
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("authenticates once, and only once, on a valid pair", () => {
    submit("someone@example.com", "s3cr3t!");
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });
});
