import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { AssessmentResultsScreen } from "./AssessmentResultsScreen";

const onContinue = jest.fn();
const onCrisisSupport = jest.fn();
const onPress = jest.fn();
const props = {
  onContinue,
  steps: [
    { detail: "3 minutes.", iconName: "wind", label: "Try a breath", onPress },
    { detail: "A friend.", iconName: "user", label: "Tell someone" },
  ],
  summary: "You said you feel mostly low.",
};

beforeEach(() => jest.clearAllMocks());

it("thanks, takes up what was said, and gives next steps", () => {
  const view = render(<AssessmentResultsScreen {...props} />);
  expect(view.getByText("Thank you")).toBeTruthy();
  expect(view.getByText("You said you feel mostly low.")).toBeTruthy();
  expect(view.getByText("Try a breath")).toBeTruthy();
  expect(view.getByTestId("medical-disclaimer")).toBeTruthy();
  expect(view.toJSON()).toMatchSnapshot();
});

it("puts people before the next steps when things sound hard", () => {
  const view = render(<AssessmentResultsScreen {...props} onCrisisSupport={onCrisisSupport} />);
  const page = JSON.stringify(view.toJSON());
  expect(page.indexOf("people-section")).toBeGreaterThan(-1);
  expect(page.indexOf("people-section")).toBeLessThan(page.indexOf("recommendations-section"));
  fireEvent.press(view.getByTestId("crisis-support-button"));
  expect(onCrisisSupport).toHaveBeenCalledTimes(1);
});

it("offers no one to call when nothing sounds hard", () => {
  const view = render(<AssessmentResultsScreen {...props} />);
  expect(view.queryByTestId("crisis-support-button")).toBeNull();
});

it("makes a button only of a step that leads somewhere", () => {
  const view = render(<AssessmentResultsScreen {...props} />);
  fireEvent.press(view.getByText("Try a breath"));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(view.queryByLabelText("Tell someone. A friend.")).toBeNull();
});

it("goes on", () => {
  const view = render(<AssessmentResultsScreen {...props} />);
  fireEvent.press(view.getByTestId("continue-button"));
  expect(onContinue).toHaveBeenCalledTimes(1);
});
