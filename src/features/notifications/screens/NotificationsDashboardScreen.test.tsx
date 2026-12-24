import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { NotificationsDashboardScreen } from "./NotificationsDashboardScreen";

const props = () => ({ onBack: jest.fn(), onNotificationPress: jest.fn(), onReminders: jest.fn() });
const GROUPS = [
  {
    id: "today",
    items: [
      { description: "A", hue: "sage" as const, iconName: "heart", id: "a", time: "06:00 PM", title: "Check in", unread: true },
      { description: "B", hue: "peach" as const, iconName: "moon", id: "b", time: "05:00 PM", title: "Wind down" },
    ],
    label: "Today",
  },
];

it("shows nothing it was not given, and leads to setting reminders up", () => {
  const p = props();
  const view = render(<NotificationsDashboardScreen {...p} />);
  expect(view.getByTestId("inbox-empty-state")).toBeTruthy();
  expect(view.queryByTestId("mark-all-read-button")).toBeNull();
  fireEvent.press(view.getByText("Set up reminders"));
  expect(p.onReminders).toHaveBeenCalledTimes(1);
});

it("tells new from read, also to a screen reader", () => {
  const p = props();
  const onMarkAllRead = jest.fn();
  const view = render(
    <NotificationsDashboardScreen {...p} notifications={GROUPS} unreadCount={1} onMarkAllRead={onMarkAllRead} />,
  );
  expect(view.getByLabelText(/Check in.*unread/)).toBeTruthy();
  expect(view.queryByLabelText(/Wind down.*unread/)).toBeNull();
  fireEvent.press(view.getByTestId("notification-row-b"));
  expect(p.onNotificationPress).toHaveBeenCalledWith("b");
  fireEvent.press(view.getByTestId("mark-all-read-button"));
  expect(onMarkAllRead).toHaveBeenCalledTimes(1);
});
