/**
 * What a person's own entries say, and nothing more.
 *
 * @description Every number here is arithmetic over logged moods and nights.
 *   When there is too little to go on the answer is "not yet": in a mental
 *   health app a pattern that is not there is worse than none. Wording stays
 *   with "on days when…", because these are coincidences, not causes.
 */
import type { MoodEntry, MoodLevel, SleepEntry } from "@/shared/data/types";
import { localDateKey } from "@/shared/utils/dates";

/** Days needed on each side before two groups are compared. */
const MIN_DAYS_PER_GROUP = 3;
/** Nights with a mood the next day before the sleep chart is drawn. */
export const MIN_SLEEP_PAIRS = 5;
/** Smallest difference on the 1–5 scale worth mentioning. */
const MIN_DIFFERENCE = 0.5;
const GOOD_NIGHT_HOURS = 7;
/** Narrowest stretch of hours on the chart, so that 7:00 and 7:10 look alike. */
const MIN_CHART_SPAN = 4;
const HOUR_MS = 3_600_000;

const WEEKDAYS = [
  "Sundays",
  "Mondays",
  "Tuesdays",
  "Wednesdays",
  "Thursdays",
  "Fridays",
  "Saturdays",
];

export interface SleepPair {
  /** The morning, `YYYY-MM-DD`. */
  readonly date: string;
  readonly hours: number;
  readonly mood: number;
}

export interface MoodDifference {
  /** e.g. "exercise", or a weekday such as "Mondays" */
  readonly subject: string;
  readonly kind: "influence" | "weekday";
  readonly withAverage: number;
  readonly withoutAverage: number;
  readonly days: number;
}

export interface MoodPatterns {
  readonly daysLogged: number;
  readonly sleepPairs: readonly SleepPair[];
  /** Average mood after longer and shorter nights, when they really differ. */
  readonly sleepDifference: { readonly long: number; readonly short: number } | null;
  /** Largest differences first. */
  readonly differences: readonly MoodDifference[];
}

const average = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

export function findMoodPatterns(
  moods: readonly MoodEntry[],
  nights: readonly SleepEntry[],
): MoodPatterns {
  const days = new Map<string, { levels: number[]; influences: Set<string>; weekday: number }>();
  for (const entry of moods) {
    const key = localDateKey(entry.createdAt);
    const day = days.get(key) ?? {
      levels: [],
      influences: new Set<string>(),
      weekday: new Date(entry.createdAt).getDay(),
    };
    day.levels.push(entry.level);
    entry.influences?.forEach((influence) => day.influences.add(influence));
    days.set(key, day);
  }
  const daily = [...days.values()].map((day) => ({ ...day, mood: average(day.levels) }));

  const compare = (
    subject: string,
    kind: MoodDifference["kind"],
    belongs: (day: (typeof daily)[number]) => boolean,
  ): MoodDifference | null => {
    const inside = daily.filter(belongs).map((day) => day.mood);
    const outside = daily.filter((day) => !belongs(day)).map((day) => day.mood);
    if (Math.min(inside.length, outside.length) < MIN_DAYS_PER_GROUP) return null;
    const withAverage = average(inside);
    const withoutAverage = average(outside);
    if (Math.abs(withAverage - withoutAverage) < MIN_DIFFERENCE) return null;
    return { subject, kind, withAverage, withoutAverage, days: inside.length };
  };

  const influences = new Set(daily.flatMap((day) => [...day.influences]));
  const differences = [
    ...[...influences].map((name) =>
      compare(name, "influence", (day) => day.influences.has(name)),
    ),
    ...WEEKDAYS.map((name, index) =>
      compare(name, "weekday", (day) => day.weekday === index),
    ),
  ]
    .filter((difference): difference is MoodDifference => difference !== null)
    .sort(
      (a, b) =>
        Math.abs(b.withAverage - b.withoutAverage) -
        Math.abs(a.withAverage - a.withoutAverage),
    );

  // A night is filed under the morning it ended, so it pairs with that day.
  const sleepPairs = nights.flatMap((night) => {
    const day = days.get(night.date);
    if (!day) return [];
    return [{ date: night.date, hours: (night.wokeUp - night.bedtime) / HOUR_MS, mood: average(day.levels) }];
  });
  const long = sleepPairs.filter((p) => p.hours >= GOOD_NIGHT_HOURS).map((p) => p.mood);
  const short = sleepPairs.filter((p) => p.hours < GOOD_NIGHT_HOURS).map((p) => p.mood);
  const comparable = Math.min(long.length, short.length) >= MIN_DAYS_PER_GROUP;
  const sleepDifference =
    comparable && Math.abs(average(long) - average(short)) >= MIN_DIFFERENCE
      ? { long: average(long), short: average(short) }
      : null;

  return { daysLogged: daily.length, sleepPairs, sleepDifference, differences };
}

/** The level a daily average is closest to. */
export function nearestLevel(value: number): MoodLevel {
  return Math.min(5, Math.max(1, Math.round(value))) as MoodLevel;
}

/** The hours the chart runs from and to, with whole hours to label. */
export function hourAxis(pairs: readonly SleepPair[]): {
  from: number;
  to: number;
  hours: number[];
} {
  const hours = pairs.map((pair) => pair.hours);
  let from = Math.floor(Math.min(...hours));
  let to = Math.ceil(Math.max(...hours));
  while (to - from < MIN_CHART_SPAN) {
    if (from > 0) from -= 1;
    to += 1;
  }
  const step = Math.ceil((to - from) / 6);
  const count = Math.floor((to - from) / step) + 1;
  return { from, hours: Array.from({ length: count }, (_, index) => from + index * step), to };
}
