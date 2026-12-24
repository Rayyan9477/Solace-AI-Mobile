/** Reminders on phones: the system gives them, also when the app is closed. */
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { REMINDER_CONTENT } from "./content";
import { REMINDER_KINDS, type Reminder, type ReminderKind } from "./reminders";

export type DeliveryPermission = "granted" | "denied" | "undecided" | "unsupported";

const CHANNEL = "reminders";
const identifier = (kind: ReminderKind): string => `solace-reminder-${kind}`;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function toPermission({
  granted,
  canAskAgain,
}: {
  granted: boolean;
  canAskAgain: boolean;
}): DeliveryPermission {
  if (granted) return "granted";
  return canAskAgain ? "undecided" : "denied";
}

/** Whether reminders arrive while Solace is closed. */
export const worksWhenClosed = true;

export const getPermission = async (): Promise<DeliveryPermission> =>
  toPermission(await Notifications.getPermissionsAsync());

export const askPermission = async (): Promise<DeliveryPermission> =>
  toPermission(await Notifications.requestPermissionsAsync());

/** Replaces whatever was scheduled before. */
export async function schedule(reminders: readonly Reminder[]): Promise<void> {
  await cancelAll();
  if ((await getPermission()) !== "granted") return;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      importance: Notifications.AndroidImportance.DEFAULT,
      name: "Reminders",
    });
  }
  for (const { enabled, hour, kind, minute } of reminders) {
    if (!enabled) continue;
    await Notifications.scheduleNotificationAsync({
      content: {
        body: REMINDER_CONTENT[kind].notification,
        data: { kind },
        title: "Solace",
      },
      identifier: identifier(kind),
      trigger: {
        channelId: CHANNEL,
        hour,
        minute,
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
      },
    });
  }
}

export async function cancelAll(): Promise<void> {
  await Promise.all(
    REMINDER_KINDS.map((kind) =>
      Notifications.cancelScheduledNotificationAsync(identifier(kind)),
    ),
  );
}

/** Nothing to do: the system shows what was scheduled. */
export const showNow = async (_id: string, _kind: ReminderKind): Promise<void> => undefined;

/** @returns stops listening */
export function onOpened(listener: (kind: ReminderKind) => void): () => void {
  const subscription = Notifications.addNotificationResponseReceivedListener(
    ({ notification }) => {
      const kind = notification.request.content.data?.kind;
      const known = REMINDER_KINDS.find((candidate) => candidate === kind);
      if (known) listener(known);
    },
  );
  return () => subscription.remove();
}
