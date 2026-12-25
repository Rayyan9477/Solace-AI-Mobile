import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { ThemeProvider } from "@/shared/theme/useTheme";
import { HashtagChip, type HashtagChipProps } from "./HashtagChip";

const open = (props: Partial<HashtagChipProps> = {}) =>
  render(
    <ThemeProvider>
      <HashtagChip label="calm" testID="chip" {...props} />
    </ThemeProvider>,
  );

it("is a button to choose, with its state", () => {
  const onPress = jest.fn();
  const view = open({ onPress, selected: true });
  const chip = view.getByRole("button", { name: "hashtag calm" });
  expect(view.getByText("#calm")).toBeTruthy();
  expect(chip.props.accessibilityState.selected).toBe(true);
  fireEvent.press(chip);
  expect(onPress).toHaveBeenCalledTimes(1);
});

it("is only text where it cannot be pressed", () => {
  const view = open();
  expect(view.queryByRole("button")).toBeNull();
  expect(view.getByLabelText("hashtag calm")).toBeTruthy();
});

it("has no # for what is no tag", () => {
  expect(open({ isTag: false, onPress: jest.fn() }).getByText("calm")).toBeTruthy();
});
