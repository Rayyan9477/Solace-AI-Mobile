import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { isStrongEnough } from "../passwordRules";
import { ConsentScreen } from "./ConsentScreen";
import { SignUpScreen } from "./SignUpScreen";

describe("password rules", () => {
  it.each([
    ["Synthetic1pass", true],
    ["Größe1234", true],
    ["Short1a", false],
    ["nouppercase1", false],
    ["NOLOWERCASE1", false],
    ["NoDigitsHere", false],
    [`Aa1${"x".repeat(126)}`, false],
  ])("%s", (password, expected) => expect(isStrongEnough(password)).toBe(expected));
});

describe("SignUpScreen", () => {
  const props = () => ({
    onBack: jest.fn(),
    onCrisisSupport: jest.fn(),
    onSignIn: jest.fn(),
    onSubmit: jest.fn(),
  });

  it("says what is missing only after someone tried", () => {
    const p = props();
    const { getByTestId, queryByTestId } = render(<SignUpScreen {...p} />);
    expect(queryByTestId("email-error")).toBeNull();
    fireEvent.press(getByTestId("sign-up-button"));
    for (const field of ["name", "email", "password"]) {
      expect(getByTestId(`${field}-error`)).toBeTruthy();
    }
    expect(p.onSubmit).not.toHaveBeenCalled();
  });

  it("hands over exactly what was typed, password untouched", () => {
    const p = props();
    const { getByTestId } = render(<SignUpScreen {...p} />);
    fireEvent.changeText(getByTestId("name-input"), " Sam ");
    fireEvent.changeText(getByTestId("email-input"), "sam@example.com ");
    fireEvent.changeText(getByTestId("password-input"), " Synthetic1 ");
    fireEvent(getByTestId("password-input"), "submitEditing");
    expect(p.onSubmit).toHaveBeenCalledWith({
      displayName: "Sam",
      email: "sam@example.com",
      password: " Synthetic1 ",
    });
  });
});

describe("ConsentScreen", () => {
  const props = () => ({ onAccept: jest.fn(), onCrisisSupport: jest.fn(), onDecline: jest.fn() });

  it("starts with nothing ticked, and needs all three but not the fourth", () => {
    const p = props();
    const { getByTestId } = render(<ConsentScreen {...p} />);
    const ids = ["companion", "privacy", "terms", "crisis-contact"];
    for (const id of ids) {
      expect(getByTestId(`consent-${id}`).props.accessibilityState.checked).toBe(false);
    }
    fireEvent.press(getByTestId("consent-companion"));
    fireEvent.press(getByTestId("consent-privacy"));
    fireEvent.press(getByTestId("consent-crisis-contact"));
    fireEvent.press(getByTestId("accept-button"));
    expect(p.onAccept).not.toHaveBeenCalled();
    fireEvent.press(getByTestId("consent-crisis-contact"));
    fireEvent.press(getByTestId("consent-terms"));
    fireEvent.press(getByTestId("accept-button"));
    expect(p.onAccept).toHaveBeenCalledWith({ crisisContact: false });
  });

  it("lets people read before agreeing, get help, and leave", () => {
    const p = props();
    const { getByTestId } = render(<ConsentScreen {...p} />);
    fireEvent.press(getByTestId("consent-companion-read"));
    expect(getByTestId("legal-companion")).toBeTruthy();
    fireEvent.press(getByTestId("crisis-support-link"));
    fireEvent.press(getByTestId("decline-button"));
    expect(p.onCrisisSupport).toHaveBeenCalledTimes(1);
    expect(p.onDecline).toHaveBeenCalledTimes(1);
  });
});
