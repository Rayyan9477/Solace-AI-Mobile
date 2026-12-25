/** Turns clock times into nights, and nights into the figures shown. */
import type { SleepEntry } from "@/shared/data/types";
import { addDays, dayFromKey, localDateKey } from "@/shared/utils/dates";

export interface ClockTime {
  /** 0–23 */
  readonly hours: number;
  readonly minutes: number;
}

export interface Night {
  readonly bedtime: number;
  readonly wokeUp: number;
  /** The morning it ended, `YYYY-MM-DD`. */
  readonly date: string;
}

const MINUTE_MS = 60_000;

const at = (key: string, time: ClockTime): Date => {
  const day = dayFromKey(key);
  day.setHours(time.hours, time.minutes, 0, 0);
  return day;
};

/** The night that ended on the morning of `date`. */
export function nightEnding(date: string, bedtime: ClockTime, wokeUp: ClockTime): Night {
  const woke = at(date, wokeUp);
  let bed = at(date, bedtime);
  if (bed >= woke) bed = at(addDays(date, -1), bedtime);
  return { bedtime: bed.getTime(), wokeUp: woke.getTime(), date };
}

const USUAL_WAKE: ClockTime = { hours: 7, minutes: 0 };
/** Before this, someone who opens the page has not slept yet. */
const NIGHT_ENDS_AT = 4;

/** The night most likely meant, and a time of waking up that has been. */
export function nightToLog(now = new Date()): { date: string; wokeUp: ClockTime } {
  const today = localDateKey(now);
  if (now.getHours() < NIGHT_ENDS_AT) return { date: addDays(today, -1), wokeUp: USUAL_WAKE };
  const isBeforeUsual = now.getHours() < USUAL_WAKE.hours;
  return {
    date: today,
    wokeUp: isBeforeUsual
      ? { hours: now.getHours(), minutes: now.getMinutes() - (now.getMinutes() % 5) }
      : USUAL_WAKE,
  };
}

export const clockTime = (time: number): ClockTime => {
  const date = new Date(time);
  return { hours: date.getHours(), minutes: date.getMinutes() };
};

export const minutesSlept = (night: Pick<Night, "bedtime" | "wokeUp">): number =>
  Math.max(0, Math.round((night.wokeUp - night.bedtime) / MINUTE_MS));

/**
 * Average time of day someone went to bed. Counted from noon, so that 23:30
 * and 00:30 average to midnight and not to midday.
 */
export function averageBedtime(nights: readonly SleepEntry[]): ClockTime | null {
  if (nights.length === 0) return null;
  const sinceNoon = nights.map((night) => {
    const { hours, minutes } = clockTime(night.bedtime);
    return (hours * 60 + minutes + 720) % 1440;
  });
  const mean = Math.round(sinceNoon.reduce((a, b) => a + b, 0) / nights.length);
  const minutes = (mean + 720) % 1440;
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

export function averageMinutes(nights: readonly SleepEntry[]): number | null {
  if (nights.length === 0) return null;
  return Math.round(nights.reduce((sum, n) => sum + minutesSlept(n), 0) / nights.length);
}

/** "6 h 12 min", "8 h". */
export function formatDuration(minutes: number): string {
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ""}`;
}

/** In order, so that index + 1 is the stored 1–5 quality. */
export const QUALITY_WORDS = ["Very poor", "Poor", "Okay", "Good", "Very good"] as const;
