import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { ThemeProvider } from "@/shared/theme/useTheme";
import { FilterPills } from "./FilterPills";

const onChange = jest.fn();
const open = () =>
  render(
    <ThemeProvider>
      <FilterPills
        activeId="all"
        onChange={onChange}
        pills={[{ count: 3, id: "all", label: "All" }, { id: "journal", label: "Journal" }]}
      />
    </ThemeProvider>,
  );

it("shows the count, and reads it out in words", () => {
  const view = open();
  expect(view.getByText("All (3)")).toBeTruthy();
  expect(view.getByRole("tab", { name: "All, 3 items" })).toBeTruthy();
  expect(view.getByRole("tab", { name: "Journal" })).toBeTruthy();
});

it("says which one is chosen, and hands over the one that is pressed", () => {
  const view = open();
  expect(view.getByRole("tab", { name: "All, 3 items" }).props.accessibilityState.selected).toBe(true);
  expect(view.getByRole("tab", { name: "Journal" }).props.accessibilityState.selected).toBe(false);
  fireEvent.press(view.getByText("Journal"));
  expect(onChange).toHaveBeenCalledWith("journal");
});
