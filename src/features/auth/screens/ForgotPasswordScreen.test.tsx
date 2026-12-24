import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { ForgotPasswordScreen } from "./ForgotPasswordScreen";

const props = () => ({ onBack: jest.fn(), onCrisisSupport: jest.fn(), onSubmit: jest.fn() });

it("sends only a plausible address, without the spaces around it", () => {
  const p = props();
  const { getByTestId, getByText } = render(<ForgotPasswordScreen {...p} />);
  fireEvent.press(getByTestId("send-link-button"));
  expect(getByText("Enter your email address")).toBeTruthy();
  fireEvent.changeText(getByTestId("email-input"), " sam@example.com ");
  fireEvent.press(getByTestId("send-link-button"));
  expect(p.onSubmit).toHaveBeenCalledTimes(1);
  expect(p.onSubmit).toHaveBeenCalledWith("sam@example.com");
});

it("shows what happened, and always offers crisis support", () => {
  const p = props();
  const { getByTestId, getByText } = render(
    <ForgotPasswordScreen {...p} message={{ isError: true, text: "Not yet." }} />,
  );
  expect(getByText("Not yet.").props.accessibilityRole).toBe("alert");
  fireEvent.press(getByTestId("crisis-support-link"));
  fireEvent.press(getByTestId("back-button"));
  expect(p.onCrisisSupport).toHaveBeenCalledTimes(1);
  expect(p.onBack).toHaveBeenCalledTimes(1);
});
