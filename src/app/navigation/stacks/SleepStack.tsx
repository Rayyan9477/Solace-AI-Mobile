/** Sleep: last night, logging a night, and averages over time. */
import React from "react";
import { Text } from "react-native";
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from "@react-navigation/native-stack";

import {
  averageBedtime,
  averageMinutes,
  clockTime,
  minutesSlept,
  nightEnding,
  nightToLog,
  type ClockTime,
} from "../../../features/sleep/nights";
import {
  SleepDashboardScreen,
  type SleepEntry as DashboardSleepEntry,
} from "../../../features/sleep/screens/SleepDashboardScreen";
import {
  SleepInsightsScreen,
  type SleepRangeDays,
  type SleepSuggestion,
} from "../../../features/sleep/screens/SleepInsightsScreen";
import {
  SleepLogEntryScreen,
  type SleepQuality as QualityName,
} from "../../../features/sleep/screens/SleepLogEntryScreen";
import { TimePicker } from "../../../shared/components/molecules/pickers/TimePicker";
import { to24Hour } from "../../../shared/components/molecules/pickers/TimePicker.types";
import { Modal } from "../../../shared/components/molecules/overlays/Modal";
import type { SleepHistoryDay } from "../../../shared/components/organisms/sleep";
import { ScreenSkeleton } from "../../../shared/components/primitives/ScreenSkeleton";
import type { SleepEntry, SleepQuality } from "../../../shared/data/types";
import type { SleepStackParamList } from "../../../shared/types/navigation";
import { addDays, dayFromKey, localDateKey } from "../../../shared/utils/dates";
import { useTheme } from "../../../shared/theme/useTheme";
import { keepStorage } from "../../../shared/platform/keepStorage";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { useRepositories } from "../../providers/RepositoryProvider";
import { useStoredData } from "../useStoredData";

type Props<Route extends keyof SleepStackParamList> = NativeStackScreenProps<
  SleepStackParamList,
  Route
>;

const Stack = createNativeStackNavigator<SleepStackParamList>();

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_MS = 86_400_000;
const DEFAULT_BEDTIME: ClockTime = { hours: 23, minutes: 0 };
/** In order, so that index + 1 is the stored 1–5 quality. */
const QUALITIES: readonly QualityName[] = [
  "restless",
  "light",
  "okay",
  "deep",
  "restorative",
];

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** "Wed 23 to Thu 24 Dec", so that nobody has to work out which night it is. */
function nightLabel(date: string): string {
  const evening = dayFromKey(addDays(date, -1)).toLocaleDateString([], { weekday: "short" });
  const morning = dayFromKey(date).toLocaleDateString([], {
    day: "numeric",
    month: "short",
    weekday: "short",
  });
  return `${evening} night to ${morning}`;
}

function SleepDashboardRoute({
  navigation,
}: Props<"SleepDashboard">): React.ReactElement {
  const nights = useStoredData(({ sleep }) => sleep.list({ limit: 30 }));
  if (!nights) return <ScreenSkeleton testID="sleep-dashboard-skeleton" />;

  const latest = nights[0];
  return (
    <SleepDashboardScreen
      lastNight={latest ? toDashboardEntry(latest) : undefined}
      // With nothing logged this would be seven empty days posing as a week.
      weekHistory={latest ? history(nights, 7) : undefined}
      onBack={() => navigation.goBack()}
      onLogSleep={() => navigation.navigate("SleepLogEntry", {})}
      onMore={() => navigation.navigate("SleepInsights")}
    />
  );
}

function SleepLogEntryRoute({
  navigation,
  route,
}: Props<"SleepLogEntry">): React.ReactElement {
  const { sleep } = useRepositories();
  const { palette } = useTheme();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const [guess] = React.useState(() => nightToLog());
  const today = localDateKey(Date.now());
  const wanted = route.params?.date;
  const [date, setDate] = React.useState(
    wanted && DATE_KEY.test(wanted) && wanted <= today ? wanted : guess.date,
  );
  const [bedtime, setBedtime] = React.useState(DEFAULT_BEDTIME);
  const [wokeUp, setWokeUp] = React.useState(guess.wokeUp);
  const [quality, setQuality] = React.useState<QualityName>("okay");
  const [feelings, setFeelings] = React.useState<string[]>([]);
  const [picking, setPicking] = React.useState<"bedtime" | "wokeUp" | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const night = nightEnding(date, bedtime, wokeUp);
  const isOver = night.wokeUp <= Date.now();

  // A night that is there already is shown and corrected, never replaced unseen.
  const saved = useStoredData(
    async (stored) => ({ date, entry: await stored.sleep.byDate(date) }),
    date,
  );
  const isRead = saved?.date === date;
  const savedEntry = isRead ? saved.entry : null;
  const filledFrom = React.useRef<string>(undefined);
  React.useEffect(() => {
    // Once, so that coming back to this page does not undo what was changed.
    if (!savedEntry || filledFrom.current === savedEntry.id) return;
    filledFrom.current = savedEntry.id;
    setBedtime(clockTime(savedEntry.bedtime));
    setWokeUp(clockTime(savedEntry.wokeUp));
    setQuality(QUALITIES[(savedEntry.quality ?? 3) - 1] ?? "okay");
    setFeelings([...(savedEntry.feelings ?? [])]);
  }, [savedEntry]);

  const moveTo = (day: string): void => {
    if (filledFrom.current) {
      // What another night was like says nothing about this one.
      filledFrom.current = undefined;
      setBedtime(DEFAULT_BEDTIME);
      setWokeUp(guess.wokeUp);
      setQuality("okay");
      setFeelings([]);
    }
    setDate(day);
  };

  const remove = async (): Promise<void> => {
    setDeleting(false);
    try {
      if (savedEntry) await sleep.delete(savedEntry.id);
      navigation.goBack();
    } catch (error) {
      reportWriteFailure({
        operation: "sleep.delete",
        error,
        message: "We couldn't delete this night. Please try again.",
      });
    }
  };

  const handleSave = async (): Promise<void> => {
    if (saving || !isOver) return;
    setSaving(true);
    const entry = {
      ...night,
      quality: (QUALITIES.indexOf(quality) + 1) as SleepQuality,
      feelings,
    };
    try {
      const existing = await sleep.byDate(night.date);
      if (existing && existing.id !== filledFrom.current) {
        // Pressed before that night was on screen. It is about to be.
        setSaving(false);
        return;
      }
      if (existing) await sleep.update(existing.id, entry);
      else await sleep.create(entry);
      keepStorage();
      navigation.goBack();
    } catch (error) {
      setSaving(false);
      reportWriteFailure({
        operation: "sleep.save",
        error,
        message: "We couldn't save this night. It's still here — try again.",
      });
    }
  };

  if (!saved) return <ScreenSkeleton testID="sleep-log-skeleton" />;

  return (
    <>
      <SleepLogEntryScreen
        nightLabel={nightLabel(date)}
        isLastNight={date === today}
        onEarlier={() => moveTo(addDays(date, -1))}
        onLater={date < today ? () => moveTo(addDays(date, 1)) : undefined}
        problem={
          isOver ? undefined : "That time has not come yet. Change when you woke up, or pick an earlier night."
        }
        onDelete={savedEntry ? () => setDeleting(true) : undefined}
        durationMinutes={minutesSlept(night)}
        bedtime={formatClock(bedtime)}
        wokeUp={formatClock(wokeUp)}
        quality={quality}
        feelings={feelings}
        onClose={() => navigation.goBack()}
        onBedtimePress={() => setPicking("bedtime")}
        onWokeUpPress={() => setPicking("wokeUp")}
        onQualityChange={setQuality}
        onFeelingsChange={setFeelings}
        onSave={() => void handleSave()}
      />
      <Modal
        visible={picking !== null}
        title={picking === "wokeUp" ? "Woke up" : "Bedtime"}
        onDismiss={() => setPicking(null)}
      >
        <TimePicker
          key={picking}
          testID="sleep-time-picker"
          value={picking === "wokeUp" ? wokeUp : bedtime}
          minuteInterval={5}
          onCancel={() => setPicking(null)}
          onConfirm={(value) => {
            const { hours, minutes } = to24Hour(value);
            (picking === "wokeUp" ? setWokeUp : setBedtime)({ hours, minutes });
            setPicking(null);
          }}
        />
      </Modal>
      <Modal
        visible={deleting}
        isAlert
        title="Delete this night?"
        onDismiss={() => setDeleting(false)}
        actions={[
          { label: "Keep it", onPress: () => setDeleting(false), variant: "secondary" },
          { label: "Delete", onPress: () => void remove(), variant: "primary" },
        ]}
      >
        <Text style={{ color: palette.warm[200] }}>It cannot be brought back.</Text>
      </Modal>
      {failureToast}
    </>
  );
}

function SleepInsightsRoute({
  navigation,
}: Props<"SleepInsights">): React.ReactElement {
  const [range, setRange] = React.useState<SleepRangeDays>(7);
  const all = useStoredData(({ sleep }) => sleep.list({ limit: 90 }));
  if (!all) return <ScreenSkeleton testID="sleep-insights-skeleton" />;

  const since = localDateKey(Date.now() - (range - 1) * DAY_MS);
  const nights = all.filter((night) => night.date >= since);
  const minutes = averageMinutes(nights);
  const bedtime = averageBedtime(nights);
  const rated = nights.flatMap((night) => night.quality ?? []);
  const figures = [
    ...(minutes === null ? [] : [{ label: "Average", value: formatDuration(minutes) }]),
    ...(bedtime ? [{ label: "Bedtime", value: formatClock(bedtime) }] : []),
    ...(rated.length > 0
      ? [
          {
            label: "Quality",
            value: `${(rated.reduce((sum, q) => sum + q, 0) / rated.length).toFixed(1)}/5`,
          },
        ]
      : []),
  ];

  return (
    <SleepInsightsScreen
      selectedRange={range}
      nightsLogged={nights.length}
      figures={figures}
      history={history(nights, range)}
      suggestions={suggestionsFor(nights, minutes)}
      onBack={() => navigation.goBack()}
      onRangeChange={setRange}
      onLogSleep={() => navigation.navigate("SleepLogEntry", {})}
    />
  );
}

function toDashboardEntry(entry: SleepEntry): DashboardSleepEntry {
  return {
    label:
      entry.date === localDateKey(Date.now())
        ? "Last night"
        : new Date(entry.wokeUp).toLocaleDateString([], {
            day: "numeric",
            month: "short",
            weekday: "short",
          }),
    durationMinutes: minutesSlept(entry),
    quality: entry.quality,
    bedtime: formatClock(clockTime(entry.bedtime)),
    wakeTime: formatClock(clockTime(entry.wokeUp)),
    // Only a sleep tracker can know these. Nobody can log them by hand.
    stages: entry.stages && {
      deep: Math.round(entry.stages.deepMinutes),
      core: Math.round(entry.stages.coreMinutes),
      rem: Math.round(entry.stages.remMinutes),
      awake: Math.round(entry.stages.awakeMinutes),
    },
  };
}

/** The past days up to today, with 0 hours where nothing was logged. */
function history(nights: readonly SleepEntry[], length: number): SleepHistoryDay[] {
  const today = new Date();
  const byDate = new Map(nights.map((night) => [night.date, night]));
  return Array.from({ length }, (_, index) => {
    const day = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - length + 1 + index,
    );
    const night = byDate.get(localDateKey(day));
    return {
      hours: night ? minutesSlept(night) / 60 : 0,
      isToday: index === length - 1,
      label:
        length === 7
          ? (DAY_LETTERS[day.getDay()] ?? "")
          : day.toLocaleDateString([], { day: "numeric", month: "short" }),
      name: day.toLocaleDateString([], { day: "numeric", month: "short", weekday: "short" }),
    };
  });
}

/** Nights needed before the averages are worth commenting on. */
const MIN_NIGHTS = 3;

function suggestionsFor(
  nights: readonly SleepEntry[],
  minutes: number | null,
): SleepSuggestion[] {
  if (nights.length < MIN_NIGHTS || minutes === null) return [];
  const suggestions: SleepSuggestion[] = [];
  if (minutes < 7 * 60) {
    suggestions.push({
      id: "more-sleep",
      iconName: "moon",
      hue: "lavender",
      title: "Under 7 hours on average",
      description: "Most adults need at least 7. Going to bed 15 minutes earlier is a small first step.",
    });
  }
  const poor = nights.filter((night) => night.quality !== undefined && night.quality <= 2);
  if (poor.length * 3 >= nights.length) {
    suggestions.push({
      id: "quality",
      iconName: "zap",
      hue: "peach",
      title: "Several restless nights",
      description: `You rated ${poor.length} of ${nights.length} nights restless or light. If it goes on for weeks, it is worth mentioning to a doctor.`,
    });
  }
  return suggestions;
}

function formatClock({ hours, minutes }: ClockTime): string {
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDuration(minutes: number): string {
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

export function SleepStack(): React.ReactElement {
  return (
    <Stack.Navigator
      initialRouteName="SleepDashboard"
      screenOptions={{ animation: "slide_from_right", headerShown: false }}
    >
      <Stack.Screen name="SleepDashboard" component={SleepDashboardRoute} />
      <Stack.Screen name="SleepLogEntry" component={SleepLogEntryRoute} />
      <Stack.Screen name="SleepInsights" component={SleepInsightsRoute} />
    </Stack.Navigator>
  );
}
