import React from "react";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { useAuth } from "@/app/AuthContext";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";
import { DeleteAccountDialog } from "./AccountRoutes";
import { ProfileStack } from "./ProfileStack";

const auth = useAuth as jest.Mock;
const USER = { displayName: "Sam", email: "sam@example.com", id: "user-1" };
const signedIn = (over: object = {}) => {
  const value = { ...auth(), mode: "remote", user: USER, ...over };
  auth.mockReturnValue(value);
  return value;
};
const open = (name: string) =>
  renderWithRepos(<ProfileStack />, {
    databaseName: `account_${name}.db`,
    navigationState: { index: 0, routes: [{ name }] },
  });

const original = auth.getMockImplementation();
afterEach(async () => {
  auth.mockReset();
  auth.mockImplementation(original);
  await closeDatabase();
});

it("offers password and account deletion only where there is an account", async () => {
  const demo = await open("AccountSettings");
  await waitFor(() => expect(demo.getByTestId("row-delete-data")).toBeTruthy());
  expect(demo.queryByTestId("row-change-password")).toBeNull();
  expect(demo.queryByTestId("row-delete-account")).toBeNull();
  demo.unmount();
  signedIn();
  const remote = await open("AccountSettings");
  await waitFor(() => expect(remote.getByTestId("row-change-password")).toBeTruthy());
  expect(remote.getByTestId("row-delete-account")).toBeTruthy();
});

it("keeps the form open, with the reason, when the password was wrong", async () => {
  const changePassword = jest.fn().mockResolvedValue({ message: "Not it.", ok: false });
  signedIn({ changePassword });
  const view = await open("ChangePassword");
  await waitFor(() => expect(view.getByTestId("current-password-input")).toBeTruthy());
  fireEvent.changeText(view.getByTestId("current-password-input"), "Synthetic1pass");
  fireEvent.changeText(view.getByTestId("new-password-input"), "Synthetic1pass");
  fireEvent.press(view.getByTestId("save-password-button"));
  expect(changePassword).not.toHaveBeenCalled(); // the same one again
  fireEvent.changeText(view.getByTestId("new-password-input"), "Another2pass");
  fireEvent.press(view.getByTestId("save-password-button"));
  await waitFor(() => expect(view.getByText("Not it.")).toBeTruthy());
  expect(changePassword).toHaveBeenCalledWith("Synthetic1pass", "Another2pass");
});

it("saves changed goals", async () => {
  const view = await open("Goals");
  await waitFor(() => expect(view.getByTestId("goal-tile-sleep")).toBeTruthy());
  fireEvent.press(view.getByTestId("goal-tile-sleep"));
  fireEvent.press(view.getByTestId("continue-button"));
  await waitFor(async () =>
    expect(await view.repos.settings.getValue("profile.goals")).toBe('["sleep"]'),
  );
});

it("deletes nothing without a password", async () => {
  const deleteAccount = jest.fn().mockResolvedValue({ message: "Wrong password.", ok: false });
  signedIn({ deleteAccount });
  const view = await renderWithRepos(<DeleteAccountDialog visible onClose={jest.fn()} />, {
    databaseName: "account_delete.db",
  });
  await waitFor(() => expect(view.getByTestId("delete-password-input")).toBeTruthy());
  fireEvent.press(view.getByText("Delete account"));
  expect(deleteAccount).not.toHaveBeenCalled();
  fireEvent.changeText(view.getByTestId("delete-password-input"), "guess");
  fireEvent.press(view.getByText("Delete account"));
  await waitFor(() => expect(view.getByText("Wrong password.")).toBeTruthy());
  expect(deleteAccount).toHaveBeenCalledWith("guess", expect.any(Function));
});
