import React from "react";
import { render } from "@testing-library/react-native";

import { ThemeProvider } from "@/shared/theme/useTheme";
import { MoodPicker } from "./MoodPicker";

const HIDDEN = { includeHiddenElements: true };
const open = (value: 1 | 2 | 3 | 4 | 5 | null) =>
  render(
    <ThemeProvider>
      <MoodPicker value={value} onChange={jest.fn()} accessibilityLabel="Mood" />
    </ThemeProvider>,
  );

it("says what both ends mean, while nothing is chosen", () => {
  const view = open(null);
  expect(view.getByText("Struggling", HIDDEN)).toBeTruthy();
  expect(view.getByText("Overjoyed", HIDDEN)).toBeTruthy();
});

it("says what was chosen, and to screen readers only once", () => {
  const view = open(4);
  expect(view.getByText("Content", HIDDEN)).toBeTruthy();
  expect(view.queryByText("Overjoyed", HIDDEN)).toBeNull();
  expect(view.queryByText("Content")).toBeNull();
  expect(view.getByRole("radio", { name: "Content" })).toBeTruthy();
});
