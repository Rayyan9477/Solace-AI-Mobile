/** Enter sends on a computer, and begins a line everywhere else. */
import React from "react";
import { Platform } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";

import { MessageInput } from "./MessageInput";

const mockWindow = { fontScale: 1, height: 900, scale: 1, width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

const os = Platform.OS;
const computer = (width: number, hasMouse: boolean, platform = "web"): void => {
  Platform.OS = platform as typeof Platform.OS;
  mockWindow.width = width;
  window.matchMedia = jest.fn().mockReturnValue({ matches: hasMouse });
};

afterEach(() => {
  Platform.OS = os;
});

const press = (nativeEvent: object) => {
  const onSend = jest.fn();
  const preventDefault = jest.fn();
  const view = render(<MessageInput testID="m" value="Hello" onSend={onSend} />);
  fireEvent(view.getByTestId("m-field"), "keyPress", { nativeEvent, preventDefault });
  return { onSend, preventDefault };
};

it("sends with Enter on a computer", () => {
  computer(1440, true);
  const { onSend, preventDefault } = press({ key: "Enter", shiftKey: false });
  expect(onSend).toHaveBeenCalledWith("Hello", undefined);
  expect(preventDefault).toHaveBeenCalled();
});

it.each([
  ["Shift+Enter", { key: "Enter", shiftKey: true }],
  ["a character still being composed", { isComposing: true, key: "Enter" }],
  ["the same in Safari", { key: "Enter", keyCode: 229 }],
  ["another key", { key: "a" }],
])("leaves %s to the field", (_, keys) => {
  computer(1440, true);
  const { onSend, preventDefault } = press(keys);
  expect(onSend).not.toHaveBeenCalled();
  expect(preventDefault).not.toHaveBeenCalled();
});

it.each([
  ["a phone's browser", 390, false, "web"],
  ["a phone held sideways", 915, false, "web"],
  ["a narrow window", 600, true, "web"],
  ["a tablet app", 1200, true, "ios"],
])("begins a line with Enter on %s", (_, width, hasMouse, platform) => {
  computer(width, hasMouse, platform);
  const { onSend, preventDefault } = press({ key: "Enter" });
  expect(onSend).not.toHaveBeenCalled();
  expect(preventDefault).not.toHaveBeenCalled();
});
