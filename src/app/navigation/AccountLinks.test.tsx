/** The links in our emails, opened through the app's real URL table. */
import React from "react";
import { NavigationContainer, getStateFromPath } from "@react-navigation/native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";

import { getBackend } from "../../shared/services/backend";
import { ApiError } from "../../shared/services/backend/http";
import { linking } from "./linking";
import { RootNavigator } from "./RootNavigator";

jest.mock("@react-navigation/native", () => jest.requireActual("@react-navigation/native"));
jest.mock("../../shared/services/backend", () => ({
  ...jest.requireActual("../../shared/services/backend"),
  getBackend: jest.fn(),
}));

const account = {
  requestPasswordReset: jest.fn().mockResolvedValue(undefined),
  resetPassword: jest.fn(),
  verifyEmail: jest.fn(),
};

const open = (path: string) =>
  render(
    <NavigationContainer
      initialState={getStateFromPath(path, linking.config as never)}
    >
      <RootNavigator isAuthenticated={false} hasConsented={false} hasCompletedOnboarding={false} />
    </NavigationContainer>,
  );

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  (getBackend as jest.Mock).mockReturnValue({ account, mode: "remote" });
  account.verifyEmail.mockReset().mockResolvedValue(undefined);
  account.resetPassword.mockReset().mockResolvedValue(undefined);
});
afterEach(() => jest.clearAllMocks());

it("confirms an address once, with everything the link carries", async () => {
  const view = open("/verify-email?user_id=user-1&token=abc");
  await waitFor(() => expect(view.getByText("Your email is confirmed")).toBeTruthy());
  expect(account.verifyEmail.mock.calls).toEqual([["abc", "user-1"]]);
});

it("says so when a link is used up, or cut short", async () => {
  account.verifyEmail.mockRejectedValue(new ApiError("rejected", 400));
  const used = open("/verify-email?token=abc");
  await waitFor(() => expect(used.getByText(/expired or was already used/)).toBeTruthy());
  used.unmount();
  account.verifyEmail.mockClear();
  const cut = open("/verify-email");
  await waitFor(() => expect(cut.getByText(/incomplete/)).toBeTruthy());
  expect(account.verifyEmail).not.toHaveBeenCalled();
});

it("offers a new link where the old one is dead, and says nothing about who has an account", async () => {
  account.resetPassword.mockRejectedValue(new ApiError("rejected", 400));
  const view = open("/reset-password?token=abc");
  await waitFor(() => expect(view.getByTestId("new-password-input")).toBeTruthy());
  fireEvent.changeText(view.getByTestId("new-password-input"), "Synthetic1pass");
  fireEvent.press(view.getByTestId("save-password-button"));
  await waitFor(() => expect(view.getByTestId("new-link-button")).toBeTruthy());
  fireEvent.changeText(view.getByTestId("email-input"), "sam@example.com");
  fireEvent.press(view.getByTestId("new-link-button"));
  await waitFor(() => expect(view.getByText(/If that address has an account/)).toBeTruthy());
  expect(account.requestPasswordReset).toHaveBeenCalledWith("sam@example.com");
});

it("changes the password only when the new one is good enough", async () => {
  const view = open("/reset-password?token=abc");
  await waitFor(() => expect(view.getByTestId("new-password-input")).toBeTruthy());
  fireEvent.changeText(view.getByTestId("new-password-input"), "short");
  fireEvent.press(view.getByTestId("save-password-button"));
  expect(account.resetPassword).not.toHaveBeenCalled();
  fireEvent.changeText(view.getByTestId("new-password-input"), "Synthetic1pass");
  fireEvent.press(view.getByTestId("save-password-button"));
  await waitFor(() => expect(view.getByText("Your password is changed")).toBeTruthy());
  expect(account.resetPassword).toHaveBeenCalledWith("abc", "Synthetic1pass");
});
