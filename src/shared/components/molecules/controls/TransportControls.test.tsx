import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { ThemeProvider } from "@/shared/theme/useTheme";
import { TransportControls, type TransportControlsProps } from "./TransportControls";

const onPlayPause = jest.fn();
const onBack = jest.fn();
const open = (props: Partial<TransportControlsProps> = {}) =>
  render(
    <ThemeProvider>
      <TransportControls isPlaying={false} onPlayPause={onPlayPause} playTestID="play" {...props} />
    </ThemeProvider>,
  );

it("says in words what each button does", () => {
  const view = open({
    left: { icon: "rotate-ccw", label: "15 s back", name: "Skip back 15 seconds", onPress: onBack, testID: "back" },
  });
  expect(view.getByText("Play")).toBeTruthy();
  expect(view.getByText("15 s back")).toBeTruthy();
  fireEvent.press(view.getByLabelText("Skip back 15 seconds"));
  expect(onBack).toHaveBeenCalledTimes(1);
  fireEvent.press(view.getByTestId("play"));
  expect(onPlayPause).toHaveBeenCalledTimes(1);
});

it("changes its word while something plays, and can be read out in full", () => {
  const view = open({ isPlaying: true, playLabel: "Resume", playName: "Pause breathing exercise" });
  expect(view.getByText("Pause")).toBeTruthy();
  expect(view.getByLabelText("Pause breathing exercise")).toBeTruthy();
});

it("leaves out what there is not", () => {
  expect(open().getAllByRole("button")).toHaveLength(1);
});
