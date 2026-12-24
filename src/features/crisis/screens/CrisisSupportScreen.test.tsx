import React from "react";
import { AccessibilityInfo } from "react-native";
import { fireEvent, render, within } from "@testing-library/react-native";

import { CrisisSupportScreen, type CrisisSupportScreenProps } from "./CrisisSupportScreen";

const CONTACT = { name: "Jordan", phone: "+15550123456", relationship: "Sibling" };

function open(props: Partial<CrisisSupportScreenProps> = {}) {
  const calls = {
    onCallAssaultLine: jest.fn(),
    onCallEmergency: jest.fn(),
    onCallEmergencyContact: jest.fn(),
    onCallHotline: jest.fn(),
    onCallViolenceLine: jest.fn(),
    onChatOnline: jest.fn(),
    onClose: jest.fn(),
    onDismiss: jest.fn(),
    onInternational: jest.fn(),
    onStartChat: jest.fn(),
    onTextLine: jest.fn(),
  };
  return { calls, ...render(<CrisisSupportScreen {...calls} emergencyContact={CONTACT} {...props} />) };
}

it.each([
  ["call-988-button", "onCallHotline"],
  ["call-emergency-button", "onCallEmergency"],
  ["text-line-button", "onTextLine"],
  ["chat-988-button", "onChatOnline"],
  ["international-button", "onInternational"],
  ["violence-line-button", "onCallViolenceLine"],
  ["assault-line-button", "onCallAssaultLine"],
  ["emergency-contact-button", "onCallEmergencyContact"],
  ["start-chat-button", "onStartChat"],
  ["dismiss-link", "onDismiss"],
  ["close-button", "onClose"],
] as const)("%s leads somewhere", (testID, prop) => {
  const { calls, getByTestId } = open();
  fireEvent.press(getByTestId(testID));
  expect(calls[prop]).toHaveBeenCalledTimes(1);
});

it("has trained people first, before a friend and before Solace", () => {
  const order = open()
    .getAllByRole("button")
    .map(({ props }) => props.testID)
    .filter(Boolean);
  const at = (testID: string) => order.indexOf(testID);
  expect(at("call-988-button")).toBe(at("close-button") + 1);
  expect(at("emergency-contact-button")).toBeGreaterThan(at("chat-988-button"));
  expect(at("start-chat-button")).toBeGreaterThan(at("assault-line-button"));
});

it("names the saved contact, and shows nothing in its place without one", () => {
  expect(open().getByText("Call Jordan")).toBeTruthy();
  expect(open().getByText("Sibling, your emergency contact")).toBeTruthy();
  expect(open({ emergencyContact: undefined }).queryByTestId("emergency-contact-button")).toBeNull();
});

it("shows the number below what was pressed", () => {
  const view = open({
    numberToDial: { instruction: "Dial this:", number: "1-800-799-7233", resource: "violence" },
  });
  expect(within(view.getByTestId("number-to-dial")).getByText("1-800-799-7233")).toBeTruthy();
});

it("is told to screen readers at once, the heading first, and only once", () => {
  const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
  announce.mockClear();
  const view = open();
  const region = view.getByTestId("crisis-alert-region");
  expect(region.props.accessibilityRole).toBe("alert");
  expect(region.props.accessibilityLiveRegion).toBe("assertive");
  expect(within(region).getByRole("header").props.children).toBe("We’re here for you.");
  view.rerender(<CrisisSupportScreen {...view.calls} />);
  expect(announce).toHaveBeenCalledTimes(1);
  expect(announce.mock.calls[0]![0]).toMatch(/^We’re here for you\. You can talk to someone/);
});
