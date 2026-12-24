/**
 * Dashboard Stack Navigator
 * @description Navigation stack for dashboard / home feature screens.
 *
 * Sprint 4 (prototype v4.2): slimmed to HomeDashboard. The Solace-Score
 * detail / insights / suggestions sub-screens were deleted; S6 builds
 * Home v2 (prototype #20) which absorbs the score-card + insights inline.
 *
 * Sprint 11: Home wired to repository aggregates — latest mood feeds the
 * mood selector default; recent mood + journal counts feed the streak +
 * score tiles. Mood writes from this surface persist via `mood.create()`.
 *
 * Phase 1.6: the check-in write no longer fails silently. `setPendingMood(m)`
 * ran before the write and `.catch(() => undefined)` never undid it, so a
 * rejected write left the tapped face highlighted for the rest of the session
 * — the UI asserting a check-in the database had never accepted.
 */

import React, { useCallback, useState } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useNavigation, type NavigationProp } from "@react-navigation/native";
import type {
  DashboardStackParamList,
  RootStackParamList,
} from "../../../shared/types/navigation";

import {
  HomeDashboardScreen,
} from "../../../features/dashboard/screens/HomeDashboardScreen";
import type { MoodLevel } from "../../../shared/components/primitives";
import type { MoodEntry } from "../../../shared/data/types";
import { ScreenSkeleton } from "../ScreenSkeleton";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { confirmSaved } from "../../../shared/platform/confirmSaved";
import { GOALS_KEY, parseGoals, practicesFor } from "../../../shared/content/goals";
import { formatDay, localDateKey } from "../../../shared/utils/dates";
import { useRepositories } from "../../providers/RepositoryProvider";
import { CHECKED_AT_KEY } from "../Assessment";
import { practiceRoute } from "../practiceRoute";
import { useUnreadCount } from "../../ReminderRunner";
import { useAccountProfile } from "../useAccountProfile";
import { useStoredData } from "../useStoredData";

const Stack = createNativeStackNavigator<DashboardStackParamList>();

/** Trying out the faces is one answer, not five. */
const SAME_ANSWER_MS = 10 * 60 * 1000;

const isStillBeingAnswered = ({ createdAt, influences, note }: MoodEntry): boolean =>
  Date.now() - createdAt < SAME_ANSWER_MS &&
  localDateKey(createdAt) === localDateKey(Date.now()) &&
  !note &&
  !influences?.length;

function HomeDashboardScreenContainer(): React.ReactElement {
  const { mood } = useRepositories();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const profile = useAccountProfile();
  const unreadCount = useUnreadCount();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  // The face just tapped, or null to show what the database has.
  const [pendingMood, setPendingMood] = useState<MoodLevel | null>(null);
  /** Goes up when a check-in was saved, to read everything again. */
  const [saved, setSaved] = useState(0);
  /** One after the other, or two quick taps would not know of each other. */
  const lastWrite = React.useRef<Promise<void>>(Promise.resolve());
  const data = useStoredData(async ({ mood: moods, settings }) => {
    const [latest, streakDays, checkedAt, goals] = await Promise.all([
      moods.list({ limit: 1 }),
      moods.getStreak(),
      settings.getValue(CHECKED_AT_KEY),
      settings.getValue(GOALS_KEY),
    ]);
    const checkedInToday =
      latest[0] && localDateKey(latest[0].createdAt) === localDateKey(Date.now());
    return {
      practices: practicesFor(parseGoals(goals)),
      // Yesterday's face lit up under "right now" would answer for the user.
      todayMood: checkedInToday ? latest[0]!.level : null,
      streakDays,
      checkedOn: Number(checkedAt) > 0 ? formatDay(Number(checkedAt)) : undefined,
    };
  }, saved);
  // What was read is newer than what was tapped.
  React.useEffect(() => setPendingMood(null), [data]);

  const handleMoodChange = useCallback(
    (m: MoodLevel | null) => {
      // Optimistic: light the face immediately, the check-in is one tap and
      // waiting on SQLite to confirm it would feel broken.
      setPendingMood(m);
      if (m === null) return;
      const write = async (): Promise<void> => {
        const [latest] = await mood.list({ limit: 1 });
        if (latest && isStillBeingAnswered(latest)) await mood.update(latest.id, { level: m });
        else await mood.create({ level: m });
      };
      lastWrite.current = lastWrite.current
        .then(write)
        .then(() => {
          setSaved((count) => count + 1);
          confirmSaved();
        })
        .catch((error: unknown) => {
          // Roll the optimistic overlay back to nothing so the displayed mood
          // falls through to `data.todayMood` — the last value the
          // database actually accepted. Clearing to `null` rather than to the
          // previous selection avoids a stale-closure race when the user taps
          // two faces before the first write settles.
          setPendingMood(null);
          reportWriteFailure({
            operation: "mood.create",
            error,
            message: "We couldn't save that check-in. Tap again to retry.",
            context: { level: m, surface: "home" },
          });
        });
    },
    [mood, reportWriteFailure],
  );

  if (!data || !profile) {
    return (
      <ScreenSkeleton testID="home-dashboard-skeleton" />
    );
  }

  const openLibrary = (): void =>
    navigation.navigate("MindfulModal", { screen: "MindfulnessLibrary" });

  return (
    <>
      <HomeDashboardScreen
        userName={profile.name?.split(" ")[0]}
        todayMood={pendingMood ?? data.todayMood}
        onMoodChange={handleMoodChange}
        checkedOn={data.checkedOn}
        onCheck={() => navigation.navigate("CheckModal", { screen: "AssessmentIntro" })}
        streakDays={data.streakDays}
        shortcuts={[
          {
            id: "breathe",
            label: "Breathe",
            iconName: "wind",
            hue: "sage",
            onPress: () =>
              navigation.navigate("MindfulModal", {
                screen: "BreathingExerciseActive",
                params: {},
              }),
          },
          {
            id: "sleep",
            label: "Sleep",
            iconName: "moon",
            hue: "lavender",
            onPress: () =>
              navigation.navigate("SleepModal", { screen: "SleepDashboard" }),
          },
          {
            id: "sounds",
            label: "Sounds",
            iconName: "waves",
            hue: "aurora",
            onPress: () =>
              navigation.navigate("MindfulModal", { screen: "Soundscapes" }),
          },
          {
            id: "support",
            label: "Get help",
            iconName: "phone",
            hue: "peach",
            onPress: () =>
              navigation.navigate("CrisisModal", { screen: "CrisisSupport" }),
          },
        ]}
        articles={data.practices}
        onArticlePress={(id) =>
          navigation.navigate("MindfulModal", practiceRoute(id))
        }
        onAllPracticesPress={openLibrary}
        hasUnreadNotifications={unreadCount > 0}
        onNotificationsPress={() =>
          navigation.navigate("NotificationsModal", { screen: "NotificationsInbox" })
        }
      />
      {failureToast}
    </>
  );
}

export function DashboardStack(): React.ReactElement {
  return (
    <Stack.Navigator
      initialRouteName="HomeDashboard"
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen
        name="HomeDashboard"
        component={HomeDashboardScreenContainer}
      />
    </Stack.Navigator>
  );
}

