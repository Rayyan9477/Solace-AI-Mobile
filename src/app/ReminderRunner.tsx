/** Watches the clock while Solace is open, and fills the inbox. */
import React from "react";
import { AppState } from "react-native";
import { useNavigation, type NavigationProp } from "@react-navigation/native";

import { cancelAll, onOpened, schedule, showNow } from "../shared/reminders/deliver";
import {
  dueToday,
  parseReminders,
  REMINDERS_KEY,
  type ReminderKind,
} from "../shared/reminders/reminders";
import type { RootStackParamList } from "../shared/types/navigation";
import { localDateKey } from "../shared/utils/dates";
import { logSilentFailure } from "../shared/utils/logSilentFailure";
import { practiceRoute } from "./navigation/practiceRoute";
import { useRepositories, type Repositories } from "./providers/RepositoryProvider";

const CHECK_EVERY_MS = 20_000;

/** Whether today already has what the reminder would ask for. */
async function isAlreadyDone(
  kind: ReminderKind,
  { journal, mindful, mood }: Repositories,
  now: number,
): Promise<boolean> {
  const latest = async (): Promise<number | undefined> => {
    switch (kind) {
      case "mood":
        return (await mood.list({ limit: 1 }))[0]?.createdAt;
      case "journal":
        return (await journal.list({ limit: 1 }))[0]?.createdAt;
      case "practice":
        return (await mindful.list({ limit: 1 }))[0]?.completedAt;
      case "sleep":
        return undefined;
    }
  };
  const time = await latest();
  return time !== undefined && localDateKey(time) === localDateKey(now);
}

/** Gives every reminder that has become due since the last look. */
export async function giveDueReminders(
  repositories: Repositories,
  now = new Date(),
): Promise<void> {
  const { inbox, settings } = repositories;
  const reminders = parseReminders(await settings.getValue(REMINDERS_KEY));
  for (const due of dueToday(reminders, now)) {
    if (await inbox.has(due.id)) continue;
    if (await isAlreadyDone(due.kind, repositories, now.getTime())) continue;
    if (await inbox.add(due)) await showNow(due.id, due.kind);
  }
}

export function openReminder(
  navigation: Pick<NavigationProp<RootStackParamList>, "navigate">,
  kind: ReminderKind,
): void {
  switch (kind) {
    case "mood":
      navigation.navigate("MainFlow", {
        params: { initial: false, params: {}, screen: "MoodSelector" },
        screen: "MoodTab",
      }, { pop: true });
      break;
    case "journal":
      navigation.navigate("MainFlow", {
        params: { initial: false, screen: "CreateJournalEntry" },
        screen: "JournalTab",
      }, { pop: true });
      break;
    case "practice":
      navigation.navigate("MindfulModal", { screen: "MindfulnessLibrary" }, { pop: true });
      break;
    case "sleep":
      navigation.navigate("MindfulModal", practiceRoute("wind-down"), { pop: true });
      break;
  }
}

/** Mounted while someone is signed in. */
export function ReminderRunner(): null {
  const repositories = useRepositories();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();

  React.useEffect(() => {
    if (!repositories.isReady) return undefined;
    let isLooking = false;
    const look = async (): Promise<void> => {
      if (isLooking) return;
      isLooking = true;
      try {
        await giveDueReminders(repositories);
      } catch (error) {
        logSilentFailure("reminders.give", error);
      } finally {
        isLooking = false;
      }
    };
    void look();
    void repositories.settings
      .getValue(REMINDERS_KEY)
      .then((stored) => schedule(parseReminders(stored)))
      .catch((error: unknown) => logSilentFailure("reminders.schedule", error));

    const timer = setInterval(() => void look(), CHECK_EVERY_MS);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") void look();
    });
    return () => {
      clearInterval(timer);
      appState.remove();
      // Signed out: the next person on this phone gets none of them.
      cancelAll().catch((error: unknown) => logSilentFailure("reminders.cancel", error));
    };
  }, [repositories]);

  React.useEffect(() => onOpened((kind) => openReminder(navigation, kind)), [navigation]);

  return null;
}

/** How many reminders wait in the inbox, kept up to date. */
export function useUnreadCount(): number {
  const { inbox, isReady } = useRepositories();
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    if (!isReady) {
      setCount(0);
      return undefined;
    }
    let cancelled = false;
    const read = (): void => {
      inbox.unreadCount().then(
        (unread) => {
          if (!cancelled) setCount(unread);
        },
        (error: unknown) => logSilentFailure("inbox.unreadCount", error),
      );
    };
    read();
    const stop = inbox.subscribe(read);
    // Another tab may have shown one meanwhile.
    const returning = AppState.addEventListener("change", (state) => {
      if (state === "active") read();
    });
    return () => {
      cancelled = true;
      stop();
      returning.remove();
    };
  }, [inbox, isReady]);
  return count;
}
