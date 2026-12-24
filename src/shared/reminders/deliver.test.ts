/** Reminders on phones, with the system's part imitated. */
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { askPermission, cancelAll, getPermission, onOpened, schedule } from "./deliver";
import { defaultReminders, type Reminder } from "./reminders";

jest.mock("expo-notifications", () => ({
  addNotificationResponseReceivedListener: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
  cancelScheduledNotificationAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DAILY: "daily" },
  scheduleNotificationAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
}));

const phone = Notifications as jest.Mocked<typeof Notifications>;
const answer = (granted: boolean, canAskAgain = true) => ({ canAskAgain, granted }) as never;
const on = (...kinds: Reminder["kind"][]): Reminder[] =>
  defaultReminders().map((one) => ({ ...one, enabled: kinds.includes(one.kind) }));
const scheduled = () => phone.scheduleNotificationAsync.mock.calls.map(([request]) => request);
const os = Platform.OS;

beforeEach(() => {
  phone.scheduleNotificationAsync.mockClear();
  phone.cancelScheduledNotificationAsync.mockClear();
  phone.setNotificationChannelAsync.mockClear();
  phone.getPermissionsAsync.mockResolvedValue(answer(true));
});
afterEach(() => {
  Platform.OS = os;
});

it("knows whether it may, may ask, or was told no", async () => {
  expect(await getPermission()).toBe("granted");
  phone.getPermissionsAsync.mockResolvedValue(answer(false));
  expect(await getPermission()).toBe("undecided");
  phone.requestPermissionsAsync.mockResolvedValue(answer(false, false));
  expect(await askPermission()).toBe("denied");
});

it("hands the phone one daily reminder for each that is on, after taking back all", async () => {
  await schedule(on("mood", "sleep"));
  expect(phone.cancelScheduledNotificationAsync.mock.calls.map(([id]) => id)).toEqual([
    "solace-reminder-mood", "solace-reminder-journal",
    "solace-reminder-practice", "solace-reminder-sleep",
  ]);
  expect(scheduled()).toEqual([
    {
      content: { body: "Got a minute to check in?", data: { kind: "mood" }, title: "Solace" },
      identifier: "solace-reminder-mood",
      trigger: { channelId: "reminders", hour: 18, minute: 0, type: "daily" },
    },
    expect.objectContaining({
      identifier: "solace-reminder-sleep",
      trigger: { channelId: "reminders", hour: 22, minute: 0, type: "daily" },
    }),
  ]);
});

it("makes Android's channel first", async () => {
  Platform.OS = "android";
  await schedule(on("journal"));
  expect(phone.setNotificationChannelAsync).toHaveBeenCalledWith(
    "reminders",
    expect.objectContaining({ name: "Reminders" }),
  );
});

it("schedules nothing without permission, and still takes back the old", async () => {
  phone.getPermissionsAsync.mockResolvedValue(answer(false, false));
  await schedule(on("mood"));
  expect(scheduled()).toEqual([]);
  expect(phone.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(4);
});

it("takes every reminder back", async () => {
  await cancelAll();
  expect(phone.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(4);
});

it("says which reminder was tapped, and ignores anything else", () => {
  const remove = jest.fn();
  let tap: (response: unknown) => void = () => undefined;
  phone.addNotificationResponseReceivedListener.mockImplementation((listener) => {
    tap = listener as never;
    return { remove } as never;
  });
  const opened = jest.fn();
  const stop = onOpened(opened);
  const tapped = (data: object) => tap({ notification: { request: { content: { data } } } });
  tapped({ kind: "journal" });
  tapped({ kind: "something else" });
  tapped({});
  expect(opened.mock.calls).toEqual([["journal"]]);
  stop();
  expect(remove).toHaveBeenCalled();
});
