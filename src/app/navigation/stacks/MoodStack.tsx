/**
 * Mood Stack Navigator
 * @description Navigation stack for mood tracking feature screens.
 *
 * Sprint 4 (prototype v4.2): slimmed to four survivors —
 * MoodDashboard, MoodSelector (S6 reskin → DailyCheckIn), MoodCalendar,
 * MoodInsights (S8 reskin — replaces MoodAnalytics). AISuggestions and
 * MoodHistory were deleted.
 *
 * Sprint 11: each route is now a thin adapter that owns the bridge between
 * the SQLite-backed mood repository and the props-down screen components.
 * Reads use `useEffect`-driven async hydration with a SkeletonShimmer
 * fallback while `isReady === false`; the writer route persists each new
 * entry via `mood.create()` before navigating back.
 *
 * Phase 1.6: the writer route no longer swallows a failed `mood.create()`.
 * Dismissing the composer was itself the optimistic "it saved" signal, so a
 * rejected write now keeps the user where they are and says so.
 */
import React from "react";
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from "@react-navigation/native-stack";
import type { MoodStackParamList } from "../../../shared/types/navigation";

import { palette } from "../../../shared/theme";
import { MoodDashboardScreen } from "../../../features/mood/screens/MoodDashboardScreen";
import { MoodSelectorScreen } from "../../../features/mood/screens/MoodSelectorScreen";
import { MoodCalendarScreen } from "../../../features/mood/screens/MoodCalendarScreen";
import { MoodInsightsScreen } from "../../../features/mood/screens/MoodInsightsScreen";
import type {
  MoodCalendarEntry,
  CalendarMoodLevel,
} from "../../../features/mood/screens/MoodCalendarScreen";
import type { WeeklyMoodEntry } from "../../../features/mood/screens/MoodDashboardScreen";
import { ScreenSkeleton } from "../ScreenSkeleton";
import { confirmSaved } from "../../../shared/platform/confirmSaved";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import {
  findMoodPatterns,
  hourAxis,
  MIN_SLEEP_PAIRS,
  nearestLevel,
  type MoodPatterns,
  type SleepPair,
} from "../../../features/mood/moodPatterns";
import { useRepositories, type Repositories } from "../../providers/RepositoryProvider";
import { MoodDayScreen } from "../../../features/mood/screens/MoodDayScreen";
import { addDays, dayFromKey, formatDay, localDateKey } from "../../../shared/utils/dates";
import { ConfirmDelete } from "../ConfirmDelete";
import { SupportButton } from "../SupportButton";
import { useCrisisCheck } from "../useCrisisCheck";
import { useStoredData } from "../useStoredData";
import { useUnsavedGuard } from "../useUnsavedGuard";
import type {
  MoodCalendarCell,
  MoodEntry,
  MoodLevel,
} from "../../../shared/data/types";

const Stack = createNativeStackNavigator<MoodStackParamList>();

// Cosmic palette mapping: 5-level mood gradient (grief → energy)
const DEFAULT_MOOD_OPTIONS = [
  { index: 0, label: "Struggling", emoji: "😢", color: palette.lavender[500] },
  { index: 1, label: "Down", emoji: "😕", color: palette.warm[200] },
  { index: 2, label: "Neutral", emoji: "😐", color: palette.warm[200] },
  { index: 3, label: "Content", emoji: "🙂", color: palette.sage[300] },
  { index: 4, label: "Overjoyed", emoji: "😄", color: palette.peach[300] },
];

const MOOD_LABELS: Record<MoodLevel, string> = {
  1: "Struggling",
  2: "Down",
  3: "Neutral",
  4: "Content",
  5: "Overjoyed",
};

// ---------------------------------------------------------------------------
// Mood selector — write path. Persists a new mood_entry on save.
// ---------------------------------------------------------------------------

function MoodSelectorRoute({
  navigation,
  route,
}: NativeStackScreenProps<MoodStackParamList, "MoodSelector">): React.ReactElement {
  const entryId = route.params?.entryId;
  const { mood } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const [selectedIndex, setSelectedIndex] = React.useState(2);
  const [selectedInfluences, setSelectedInfluences] = React.useState<string[]>(
    [],
  );
  const [note, setNote] = React.useState("");
  const { check, openSupport } = useCrisisCheck(navigation);
  const stored = useStoredData(
    async ({ mood: moods }) => ({ entry: entryId ? await moods.byId(entryId) : null }),
    entryId,
  );
  const entry = stored?.entry;
  // Once, so that coming back to this page does not undo what was changed.
  const filledFrom = React.useRef<string>(undefined);
  React.useEffect(() => {
    if (!entry || filledFrom.current === entry.id) return;
    filledFrom.current = entry.id;
    setSelectedIndex(entry.level - 1);
    setSelectedInfluences([...(entry.influences ?? [])]);
    setNote(entry.note ?? "");
  }, [entry]);
  const { dialog, leave } = useUnsavedGuard(
    navigation,
    note.trim() !== (entry?.note ?? "") ||
      // Of a new one, choosing a face is no work to lose.
      (!!entry && filledFrom.current === entry.id &&
        (selectedIndex !== entry.level - 1 ||
          [...selectedInfluences].sort().join() !== [...(entry.influences ?? [])].sort().join())),
    () => check(note),
  );
  /** Pressed twice is still one check-in. */
  const isSaving = React.useRef(false);

  const handleSetMood = React.useCallback(() => {
    const moodLevel = (Math.min(
      Math.max(selectedIndex + 1, 1),
      5,
    ) as MoodLevel);
    // No `isReady` guard: the no-op bundle's `create` rejects with
    // "Repositories not ready", which lands in the same catch and tells the
    // user the truth. The old guard returned early and then navigated back
    // anyway, which is how the web preview silently dropped every check-in.
    if (isSaving.current) return;
    isSaving.current = true;
    check(note);
    void (async () => {
      try {
        if (entryId) {
          await mood.update(entryId, {
            influences: selectedInfluences,
            level: moodLevel,
            note: note.trim() || null,
          });
        } else await mood.create({
          level: moodLevel,
          note: note.trim().length > 0 ? note.trim() : undefined,
          influences: selectedInfluences.length > 0
            ? selectedInfluences
            : undefined,
        });
        confirmSaved();
        leave();
      } catch (error) {
        isSaving.current = false;
        // Staying put IS the rollback — dismissing the composer was the only
        // signal the user had that the check-in had been recorded.
        reportWriteFailure({
          operation: "mood.create",
          error,
          message:
            "We couldn't save this check-in. Your note is still here — try again.",
          context: { level: moodLevel },
        });
      }
    })();
  }, [
    check,
    entryId,
    leave,
    mood,
    note,
    reportWriteFailure,
    selectedIndex,
    selectedInfluences,
  ]);

  if (entryId && !stored) return <ScreenSkeleton testID="mood-selector-skeleton" />;

  return (
    <>
      <MoodSelectorScreen
        editingLabel={entry ? formatDay(entry.createdAt) : undefined}
        selectedMoodIndex={selectedIndex}
        moodOptions={DEFAULT_MOOD_OPTIONS}
        onBack={() => navigation.goBack()}
        onMoodChange={setSelectedIndex}
        onSetMood={handleSetMood}
        selectedInfluences={selectedInfluences}
        onInfluencesChange={setSelectedInfluences}
        note={note}
        onNoteChange={setNote}
        onCrisisSupport={openSupport}
      />
      {dialog}
      {failureToast}
    </>
  );
}

// ---------------------------------------------------------------------------
// Mood dashboard — read path: latest entry, weekly trend, streak, insights.
// ---------------------------------------------------------------------------

function MoodDashboardRoute({ navigation }: any): React.ReactElement {
  const stored = useStoredData(async (repositories) => ({
    patterns: await loadPatterns(repositories),
    recent: await repositories.mood.list({ limit: 100 }),
  }));

  if (!stored) {
    return (
      <ScreenSkeleton testID="mood-dashboard-skeleton" />
    );
  }

  const { patterns, recent } = stored;
  // Truthfulness contract (Phase 1): with no entries there is nothing to
  // average and no trend to draw. Passing `undefined` lets the screen render
  // its empty state; previously this sent seven flat bars and "Avg 0/5",
  // which read as real data the user had produced.
  const hasEntries = recent.length > 0;
  const weekly = hasEntries ? buildWeeklyMoodEntries(recent) : undefined;
  const latestLevel = recent[0]?.level;
  const latestLabel = latestLevel ? MOOD_LABELS[latestLevel] : undefined;
  const averageScore = weeklyAverage(recent);

  return (
    <MoodDashboardScreen
      headerAction={<SupportButton navigation={navigation} />}
      currentMoodLevel={latestLevel}
      currentMoodLabel={latestLabel}
      // A mood from weeks ago is not how someone is now.
      timestampLabel={recent[0] ? formatDay(recent[0].createdAt) : undefined}
      weeklyData={weekly}
      averageScore={averageScore}
      insights={describePatterns(patterns).insights.slice(0, 3)}
      onSeeInsights={() => navigation.navigate("MoodInsights")}
      onCalendarPress={() => navigation.navigate("MoodCalendar")}
      onLogMood={() => navigation.navigate("MoodSelector", {})}
    />
  );
}

// ---------------------------------------------------------------------------
// Mood calendar — read path: month grid sourced from getCalendar().
// ---------------------------------------------------------------------------

function MoodCalendarRoute({ navigation }: any): React.ReactElement {
  /** Months back from the current one. */
  const [monthsBack, setMonthsBack] = React.useState(0);
  // Read on every render, so a tab left open past midnight moves on by itself.
  const today = new Date();
  const shown = new Date(today.getFullYear(), today.getMonth() - monthsBack, 1);
  const before = new Date(shown.getFullYear(), shown.getMonth() - 1, 1);

  const data = useStoredData(
    async ({ mood }) => {
      const [cells, previousCells] = await Promise.all(
        [shown, before].map((month) =>
          mood.getCalendar(month.getMonth() + 1, month.getFullYear()),
        ),
      );
      return { cells: cells ?? [], previousCells: previousCells ?? [] };
    },
    shown.getTime(),
  );

  if (!data) {
    return (
      <ScreenSkeleton testID="mood-calendar-skeleton" />
    );
  }

  return (
    <MoodCalendarScreen
      month={shown.getMonth()}
      year={shown.getFullYear()}
      entries={data.cells.map((cell) => ({
        day: cell.day,
        level: averageLevelToCalendarLevel(cell.averageLevel),
        isToday: monthsBack === 0 && cell.day === today.getDate(),
      }))}
      {...summariseMonth(data.cells, data.previousCells, before)}
      onBack={() => navigation.goBack()}
      onPreviousMonth={() => setMonthsBack((months) => months + 1)}
      onNextMonth={
        monthsBack > 0 ? () => setMonthsBack((months) => months - 1) : undefined
      }
      onDayPress={(date) => navigation.navigate("MoodDay", { date })}
      onChangeView={() => navigation.navigate("MoodInsights")}
    />
  );
}

// ---------------------------------------------------------------------------
// One day — its check-ins and notes, to change or delete.
// ---------------------------------------------------------------------------

function MoodDayRoute({
  navigation,
  route,
}: NativeStackScreenProps<MoodStackParamList, "MoodDay">): React.ReactElement {
  const { mood } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const [deleting, setDeleting] = React.useState<string | null>(null);
  const [deleted, setDeleted] = React.useState(0);
  // The address can hold anything.
  const asked = dayFromKey(route.params?.date ?? "");
  const day = Number.isNaN(asked.getTime()) ? new Date() : asked;
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const to = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  const entries = useStoredData(
    ({ mood: moods }) => moods.list({ fromDate: from, toDate: to }),
    `${from.getTime()}:${deleted}`,
  );
  if (!entries) return <ScreenSkeleton testID="mood-day-skeleton" />;

  const remove = async (id: string): Promise<void> => {
    setDeleting(null);
    try {
      await mood.delete(id);
      setDeleted((count) => count + 1);
    } catch (error) {
      reportWriteFailure({
        operation: "mood.delete",
        error,
        message: "We couldn't delete this check-in. Please try again.",
      });
    }
  };

  return (
    <>
      <MoodDayScreen
        dayLabel={day.toLocaleDateString([], { day: "numeric", month: "long", weekday: "long" })}
        checkIns={entries.map((entry) => ({
          id: entry.id,
          influences: entry.influences ?? [],
          level: entry.level,
          note: entry.note,
          time: new Date(entry.createdAt).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          }),
        }))}
        onBack={() => navigation.goBack()}
        onChange={(entryId) => navigation.navigate("MoodSelector", { entryId })}
        onDelete={setDeleting}
      />
      <ConfirmDelete
        visible={deleting !== null}
        title="Delete this check-in?"
        onKeep={() => setDeleting(null)}
        onDelete={() => void (deleting && remove(deleting))}
      />
      {failureToast}
    </>
  );
}

// ---------------------------------------------------------------------------
// Mood insights — patterns in the last 90 days of moods and nights.
// ---------------------------------------------------------------------------

async function loadPatterns({
  mood,
  sleep,
}: Pick<Repositories, "mood" | "sleep">): Promise<MoodPatterns> {
  const [moods, nights] = await Promise.all([
    mood.list({ limit: 365 }),
    sleep.list({ limit: 90 }),
  ]);
  return findMoodPatterns(moods, nights);
}

function MoodInsightsRoute({ navigation }: any): React.ReactElement {
  const patterns = useStoredData(loadPatterns);

  if (!patterns) {
    return (
      <ScreenSkeleton testID="mood-insights-skeleton" />
    );
  }

  return (
    <MoodInsightsScreen
      {...describePatterns(patterns)}
      onBack={() => navigation.goBack()}
    />
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

function buildWeeklyMoodEntries(
  entries: readonly MoodEntry[],
): WeeklyMoodEntry[] {
  const today = localDateKey(Date.now());
  const buckets: { sum: number; count: number; key: string; date: Date }[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const key = addDays(today, -offset);
    buckets.push({ sum: 0, count: 0, key, date: dayFromKey(key) });
  }
  for (const entry of entries) {
    const created = localDateKey(entry.createdAt);
    const bucket = buckets.find(({ key }) => key === created);
    if (!bucket) continue;
    bucket.sum += entry.level;
    bucket.count += 1;
  }
  return buckets.map((bucket, idx) => {
    // A day with nothing logged has no bar, rather than a "neutral" one.
    const avg = bucket.count > 0 ? bucket.sum / bucket.count : 0;
    const value = avg / 5;
    const hue: WeeklyMoodEntry["hue"] = avg >= 4
      ? "sage"
      : avg <= 2
        ? "lavender"
        : "peach";
    return {
      day: WEEKDAY_LETTERS[bucket.date.getDay()] ?? "",
      name: bucket.date.toLocaleDateString([], { weekday: "long" }),
      value,
      valueLabel: bucket.count > 0 ? String(Math.round(avg * 10) / 10) : undefined,
      hue,
      today: idx === buckets.length - 1,
    };
  });
}

/** Average of the past seven days, the same days the chart shows. */
function weeklyAverage(entries: readonly MoodEntry[]): string | undefined {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const week = entries.filter((entry) => entry.createdAt >= start.getTime());
  if (week.length === 0) return undefined;
  const total = week.reduce((sum, entry) => sum + entry.level, 0);
  return `${(total / week.length).toFixed(1)}/5`;
}

/** Days needed in both months before they are compared. */
const MIN_DAYS_TO_COMPARE = 5;

function summariseMonth(
  cells: readonly MoodCalendarCell[],
  previousCells: readonly MoodCalendarCell[],
  previousMonth: Date,
): Pick<
  React.ComponentProps<typeof MoodCalendarScreen>,
  "summarySubtitle" | "highlight"
> {
  const levels = cells.flatMap((cell) => cell.averageLevel ?? []);
  const previous = previousCells.flatMap((cell) => cell.averageLevel ?? []);
  if (levels.length === 0) return { summarySubtitle: "Nothing logged this month" };

  const mean = (values: readonly number[]): number =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const days = levels.length === 1 ? "1 day" : `${levels.length} days`;
  const summarySubtitle = `${days} logged · average ${MOOD_LABELS[nearestLevel(mean(levels))].toLowerCase()}`;

  if (Math.min(levels.length, previous.length) < MIN_DAYS_TO_COMPARE) {
    return { summarySubtitle };
  }
  const now = mean(levels).toFixed(1);
  const then = mean(previous).toFixed(1);
  if (Math.abs(Number(now) - Number(then)) < 0.3) return { summarySubtitle };
  const improved = Number(now) > Number(then);
  const name = previousMonth.toLocaleDateString([], { month: "long" });
  return {
    summarySubtitle,
    highlight: {
      improved,
      title: `${improved ? "Up" : "Down"} from ${name}`,
      subtitle: `Average ${now} out of 5, compared with ${then}.`,
    },
  };
}

/** Puts the patterns found into words. */
function describePatterns(
  patterns: MoodPatterns,
): Omit<React.ComponentProps<typeof MoodInsightsScreen>, "onBack"> {
  const { daysLogged, sleepPairs, sleepDifference, differences } = patterns;
  const insights = differences.slice(0, 4).map((difference) => {
    const higher = difference.withAverage > difference.withoutAverage;
    const name =
      difference.kind === "weekday"
        ? `on ${difference.subject}`
        : `on days you tag ${difference.subject}`;
    return {
      id: `${difference.kind}-${difference.subject}`,
      iconName: difference.kind === "weekday" ? "calendar-days" : "hash",
      hue: higher ? ("sage" as const) : ("lavender" as const),
      title: `Your mood was ${higher ? "higher" : "lower"} ${name}`,
      description: `Average ${difference.withAverage.toFixed(1)} on those ${difference.days} days, ${difference.withoutAverage.toFixed(1)} on the others.`,
    };
  });

  const longerIsBetter = sleepDifference
    ? sleepDifference.long > sleepDifference.short
    : false;
  return {
    pageSubtitle:
      daysLogged === 0
        ? "Nothing logged yet"
        : daysLogged === 1
          ? "From 1 day you logged"
          : `From ${daysLogged} days you logged`,
    pattern: sleepDifference
      ? {
          title: longerIsBetter
            ? "Your mood was higher after 7+ hours of sleep."
            : "Your mood was higher after shorter nights.",
          body: "Average mood after nights of 7 hours or more, then after shorter ones. This is what your entries show, not a diagnosis.",
          high: sleepDifference.long.toFixed(1),
          low: sleepDifference.short.toFixed(1),
        }
      : undefined,
    ...(sleepPairs.length >= MIN_SLEEP_PAIRS ? sleepChart(sleepPairs) : {}),
    insights,
    notYet:
      insights.length === 0 && !sleepDifference
        ? "No clear patterns yet. Log your mood, what influenced it and how you slept for a few weeks, and anything that stands out will appear here."
        : undefined,
  };
}

/** Sleep against mood as dots, and the same days in words. */
function sleepChart(
  pairs: readonly SleepPair[],
): Pick<
  React.ComponentProps<typeof MoodInsightsScreen>,
  "hourTicks" | "scatterPoints" | "scatterRows"
> {
  const { from, to, hours } = hourAxis(pairs);
  const position = (value: number): number => (value - from) / (to - from);
  const days = pairs.map((pair) => {
    const minutes = Math.round(pair.hours * 60);
    const level = nearestLevel(pair.mood);
    return {
      label: new Date(`${pair.date}T12:00`).toLocaleDateString([], {
        day: "numeric",
        month: "short",
        weekday: "short",
      }),
      point: {
        moodLevel: (level - 1) as 0 | 1 | 2 | 3 | 4,
        x: position(pair.hours),
        y: (pair.mood - 1) / 4,
      },
      value: `${Math.floor(minutes / 60)}h ${minutes % 60}m, ${MOOD_LABELS[level]}`,
    };
  });
  return {
    hourTicks: hours.map((hour) => ({ label: `${hour}h`, value: position(hour) })),
    scatterPoints: days.map(({ label, point, value }) => ({ ...point, name: `${label}: ${value}` })),
    scatterRows: days.map(({ label, value }) => ({ label, value })),
  };
}

function averageLevelToCalendarLevel(
  avg: number | null,
): CalendarMoodLevel {
  if (avg === null) return null;
  // Repo levels are 1..5; calendar levels are 0..4. Clamp + offset.
  const rounded = Math.round(avg) - 1;
  if (rounded <= 0) return 0;
  if (rounded >= 4) return 4;
  return rounded as CalendarMoodLevel;
}

export function MoodStack(): React.ReactElement {
  return (
    <Stack.Navigator
      initialRouteName="MoodDashboard"
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="MoodDashboard" component={MoodDashboardRoute} />
      <Stack.Screen name="MoodSelector" component={MoodSelectorRoute} />
      <Stack.Screen name="MoodCalendar" component={MoodCalendarRoute} />
      <Stack.Screen name="MoodDay" component={MoodDayRoute} />
      <Stack.Screen name="MoodInsights" component={MoodInsightsRoute} />
    </Stack.Navigator>
  );
}

