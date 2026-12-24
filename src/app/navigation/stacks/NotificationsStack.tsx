/** The inbox, and which reminders fill it. */
import React from "react";
import type { NavigationProp } from "@react-navigation/native";
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from "@react-navigation/native-stack";

import {
  NotificationsDashboardScreen,
  type NotificationGroup,
} from "../../../features/notifications/screens/NotificationsDashboardScreen";
import { RemindersScreen } from "../../../features/notifications/screens/RemindersScreen";
import { Modal } from "../../../shared/components/molecules/overlays/Modal";
import { TimePicker } from "../../../shared/components/molecules/pickers/TimePicker";
import {
  formatTime,
  to24Hour,
} from "../../../shared/components/molecules/pickers/TimePicker.types";
import { ScreenSkeleton } from "../ScreenSkeleton";
import type { InboxItem } from "../../../shared/data/repositories/InboxRepository";
import { REMINDER_CONTENT } from "../../../shared/reminders/content";
import {
  askPermission,
  getPermission,
  schedule,
  worksWhenClosed,
  type DeliveryPermission,
} from "../../../shared/reminders/deliver";
import {
  parseReminders,
  REMINDERS_KEY,
  type Reminder,
  type ReminderKind,
} from "../../../shared/reminders/reminders";
import type {
  NotificationsStackParamList,
  RootStackParamList,
} from "../../../shared/types/navigation";
import { localDateKey } from "../../../shared/utils/dates";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { useRepositories } from "../../providers/RepositoryProvider";
import { openReminder, useUnreadCount } from "../../ReminderRunner";
import { confirmSaved } from "../../../shared/platform/confirmSaved";
import { closeFlow } from "../closeFlow";
import { useStoredData } from "../useStoredData";

type Props<Route extends keyof NotificationsStackParamList> = NativeStackScreenProps<
  NotificationsStackParamList,
  Route
>;

const Stack = createNativeStackNavigator<NotificationsStackParamList>();

const clock = (hours: number, minutes: number): string => formatTime({ hours, minutes });

/** Today, yesterday, and everything before. */
export function groupByDay(items: readonly InboxItem[], now = new Date()): NotificationGroup[] {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const groups = [
    { id: "today", key: localDateKey(now), label: "Today" },
    { id: "yesterday", key: localDateKey(yesterday), label: "Yesterday" },
    { id: "earlier", key: null, label: "Earlier" },
  ];
  const named = new Set(groups.map(({ key }) => key));
  return groups
    .map(({ id, key, label }) => ({
      id,
      items: items
        .filter(({ dueAt }) => {
          const day = localDateKey(dueAt);
          return key === null ? !named.has(day) : day === key;
        })
        .map((item) => {
          const due = new Date(item.dueAt);
          const time = clock(due.getHours(), due.getMinutes());
          const { description, hue, iconName, title } = REMINDER_CONTENT[item.kind];
          return {
            description,
            hue,
            iconName,
            id: item.id,
            time:
              key === null
                ? `${due.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${time}`
                : time,
            title,
            unread: !item.isRead,
          };
        }),
      label,
    }))
    .filter((group) => group.items.length > 0);
}

function InboxRoute({ navigation }: Props<"NotificationsInbox">): React.ReactElement {
  const { inbox } = useRepositories();
  const unreadCount = useUnreadCount();
  const items = useStoredData((repositories) => repositories.inbox.list(), unreadCount);
  if (!items) return <ScreenSkeleton testID="inbox-skeleton" />;

  const mark = (work: Promise<void>): void => {
    // Worst case it stays marked as new.
    work.catch((error: unknown) => logSilentFailure("inbox.markRead", error));
  };
  return (
    <NotificationsDashboardScreen
      notifications={groupByDay(items)}
      unreadCount={unreadCount}
      onBack={() => closeFlow(navigation)}
      onMarkAllRead={unreadCount > 0 ? () => mark(inbox.markAllRead()) : undefined}
      onReminders={() => navigation.navigate("Reminders")}
      onNotificationPress={(id) => {
        const item = items.find((candidate) => candidate.id === id);
        if (!item) return;
        mark(inbox.markRead(id));
        const root = navigation.getParent<NavigationProp<RootStackParamList>>();
        if (!root) return;
        closeFlow(navigation);
        openReminder(root, item.kind);
      }}
    />
  );
}

function describeDelivery(permission: DeliveryPermission | null, anyEnabled: boolean): string {
  const inbox = "Whatever you miss waits in your inbox here.";
  if (permission === "unsupported") {
    return `This browser can't show notifications. ${inbox}`;
  }
  if (permission === "denied") {
    const where = worksWhenClosed ? "your phone's settings" : "your browser's settings for this site";
    return `Notifications are blocked. You can allow them in ${where}. ${inbox}`;
  }
  if (permission === "undecided" && anyEnabled) {
    return `Solace isn't allowed to show notifications yet. ${inbox}`;
  }
  return worksWhenClosed
    ? "They arrive even when Solace is closed, and never say anything personal."
    : `In a browser they appear while Solace is open in a tab, and never say anything personal. ${inbox}`;
}

function RemindersRoute({ navigation }: Props<"Reminders">): React.ReactElement {
  const { settings } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const stored = useStoredData(async (repositories) =>
    parseReminders(await repositories.settings.getValue(REMINDERS_KEY)),
  );
  const [changed, setChanged] = React.useState<Reminder[] | null>(null);
  const [permission, setPermission] = React.useState<DeliveryPermission | null>(null);
  const [picking, setPicking] = React.useState<ReminderKind | null>(null);
  React.useEffect(() => {
    getPermission().then(setPermission, (error: unknown) =>
      logSilentFailure("reminders.permission", error),
    );
  }, []);

  if (!stored) return <ScreenSkeleton testID="reminders-skeleton" />;
  const reminders = changed ?? stored;

  const ask = async (): Promise<void> => {
    try {
      setPermission(await askPermission());
      await schedule(reminders);
    } catch (error) {
      logSilentFailure("reminders.askPermission", error);
    }
  };
  const update = async (kind: ReminderKind, change: Partial<Reminder>): Promise<void> => {
    const next = reminders.map((reminder) =>
      reminder.kind === kind ? { ...reminder, ...change, since: Date.now() } : reminder,
    );
    setChanged(next);
    try {
      await settings.set({ key: REMINDERS_KEY, value: JSON.stringify(next) });
      confirmSaved();
    } catch (error) {
      setChanged(reminders);
      reportWriteFailure({
        operation: "settings.set",
        error,
        message: "We couldn't save that reminder. Please try again.",
      });
      return;
    }
    try {
      // Asked when it makes sense, not on arrival.
      if (change.enabled && permission === "undecided") setPermission(await askPermission());
      await schedule(next);
    } catch (error) {
      logSilentFailure("reminders.schedule", error);
    }
  };

  const picked = reminders.find(({ kind }) => kind === picking);
  const anyEnabled = reminders.some(({ enabled }) => enabled);
  return (
    <>
      <RemindersScreen
        reminders={reminders}
        formatTime={clock}
        note={describeDelivery(permission, anyEnabled)}
        noteAction={
          permission === "undecided" && anyEnabled
            ? { label: "Allow notifications", onPress: () => void ask() }
            : undefined
        }
        onToggle={(kind, enabled) => void update(kind, { enabled })}
        onChangeTime={setPicking}
        onBack={() => {
          if (navigation.canGoBack()) navigation.goBack();
          else navigation.replace("NotificationsInbox");
        }}
      />
      <Modal
        visible={picked !== undefined}
        title={picked ? REMINDER_CONTENT[picked.kind].title : undefined}
        onDismiss={() => setPicking(null)}
      >
        {picked ? (
          <TimePicker
            key={picked.kind}
            testID="reminder-time-picker"
            value={{ hours: picked.hour, minutes: picked.minute }}
            minuteInterval={5}
            onCancel={() => setPicking(null)}
            onConfirm={(value) => {
              const { hours, minutes } = to24Hour(value);
              setPicking(null);
              void update(picked.kind, { hour: hours, minute: minutes });
            }}
          />
        ) : null}
      </Modal>
      {failureToast}
    </>
  );
}

export function NotificationsStack(): React.ReactElement {
  return (
    <Stack.Navigator
      initialRouteName="NotificationsInbox"
      screenOptions={{ animation: "slide_from_right", headerShown: false }}
    >
      <Stack.Screen name="NotificationsInbox" component={InboxRoute} />
      <Stack.Screen name="Reminders" component={RemindersRoute} />
    </Stack.Navigator>
  );
}
