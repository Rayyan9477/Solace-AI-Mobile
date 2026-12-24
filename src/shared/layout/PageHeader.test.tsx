import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { HelpContext } from "./Help";
import { PageHeader } from "./PageHeader";

it("has the way back, the title as a heading, and help", () => {
  const onBack = jest.fn();
  const openHelp = jest.fn();
  const view = render(
    <HelpContext.Provider value={openHelp}>
      <PageHeader title="Your month" subtitle="21 days logged" onBack={onBack} />
    </HelpContext.Provider>,
  );
  expect(view.getByRole("header").props.children).toBe("Your month");
  fireEvent.press(view.getByLabelText("Back"));
  fireEvent.press(view.getByLabelText("Get help"));
  expect(onBack).toHaveBeenCalledTimes(1);
  expect(openHelp).toHaveBeenCalledTimes(1);
});

it("leaves help out where the menu has it, or the page is help", () => {
  expect(render(<PageHeader title="Mood" />).queryByTestId("help-button")).toBeNull();
  const view = render(
    <HelpContext.Provider value={jest.fn()}>
      <PageHeader hideHelp onClose={jest.fn()} />
    </HelpContext.Provider>,
  );
  expect(view.queryByTestId("help-button")).toBeNull();
  expect(view.getByLabelText("Close")).toBeTruthy();
});

it("does nothing when the action is not possible yet", () => {
  const onPress = jest.fn();
  const view = render(<PageHeader action={{ disabled: true, label: "Save", onPress }} />);
  fireEvent.press(view.getByLabelText("Save"));
  expect(onPress).not.toHaveBeenCalled();
});
