import React from "react";
import { fireEvent, render, waitFor } from "@testing-library/react-native";

import { ThemeProvider } from "@/shared/theme/useTheme";
import { loadLicenses } from "@/shared/content/licenses";
import { LicensesScreen } from "./LicensesScreen";

jest.mock("@/shared/content/licenses", () => ({ loadLicenses: jest.fn() }));

const list = { packages: [{ license: "MIT", name: "fuse.js", text: 0, version: "7.0.0" }], texts: ["Permission is granted"] };
const open = () =>
  render(
    <ThemeProvider>
      <LicensesScreen onBack={jest.fn()} onCrisisSupport={jest.fn()} />
    </ThemeProvider>,
  );

it("shows a license when its package is chosen", async () => {
  jest.mocked(loadLicenses).mockResolvedValue(list);
  const { findByText, getByTestId, queryByText } = open();
  await findByText("fuse.js 7.0.0");
  expect(queryByText("Permission is granted")).toBeNull();
  fireEvent.press(getByTestId("license-fuse.js"));
  expect(queryByText("Permission is granted")).not.toBeNull();
});

it("says when the list did not arrive, and tries again", async () => {
  jest.mocked(loadLicenses).mockRejectedValueOnce(new Error("offline")).mockResolvedValue(list);
  const { findByText, getByText } = open();
  await findByText("We couldn't load the list. Check your connection.");
  fireEvent.press(getByText("Try again"));
  await waitFor(() => expect(getByText("fuse.js 7.0.0")).toBeTruthy());
});
