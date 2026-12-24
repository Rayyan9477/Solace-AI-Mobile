import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { SleepInsightsScreen } from "./SleepInsightsScreen";

const props = () => ({
  selectedRange: 7 as const,
  nightsLogged: 5,
  figures: [{ label: "Average", value: "7h 12m" }],
  history: [
    { hours: 7.2, label: "W", name: "Wed, Dec 23" },
    { hours: 0, isToday: true, label: "T", name: "Thu, Dec 24" },
  ],
  suggestions: [
    {
      id: "more-sleep",
      iconName: "moon",
      hue: "lavender" as const,
      title: "Under 7 hours on average",
      description: "Most adults need 7 to 9.",
    },
  ],
  onBack: jest.fn(),
  onRangeChange: jest.fn(),
  onLogSleep: jest.fn(),
});

it("shows the figures it is given and how many nights they rest on", () => {
  const { getByText } = render(<SleepInsightsScreen {...props()} />);
  expect(getByText("7h 12m")).toBeTruthy();
  expect(getByText("From 5 nights")).toBeTruthy();
  expect(getByText("Under 7 hours on average")).toBeTruthy();
});

it("offers to log a night when there are none, instead of figures", () => {
  const p = props();
  const { getByTestId, queryByText } = render(
    <SleepInsightsScreen {...p} nightsLogged={0} suggestions={[]} />,
  );
  expect(queryByText("7h 12m")).toBeNull();
  fireEvent.press(getByTestId("log-sleep-link"));
  expect(p.onLogSleep).toHaveBeenCalledTimes(1);
});

it("changes the period and says which one is chosen", () => {
  const p = props();
  const { getByTestId } = render(<SleepInsightsScreen {...p} />);
  expect(getByTestId("range-7").props.accessibilityState.checked).toBe(true);
  fireEvent.press(getByTestId("range-30"));
  expect(p.onRangeChange).toHaveBeenCalledWith(30);
  fireEvent.press(getByTestId("back-button"));
  expect(p.onBack).toHaveBeenCalledTimes(1);
});
