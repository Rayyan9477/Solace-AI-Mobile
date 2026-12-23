/** Turns clock times into nights, and nights into the figures shown. */
import type { SleepEntry } from "@/shared/data/types";
import { localDateKey } from "@/shared/utils/dates";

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

const at = (day: Date, time: ClockTime): Date =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.hours, time.minutes);

const previousDay = (day: Date): Date =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1, day.getHours(), day.getMinutes());

/** The latest night with these times that is already over. */
export function lastNight(bedtime: ClockTime, wokeUp: ClockTime, now = new Date()): Night {
  let woke = at(now, wokeUp);
  if (woke > now) woke = previousDay(woke);
  let bed = at(woke, bedtime);
  if (bed >= woke) bed = previousDay(bed);
  return { bedtime: bed.getTime(), wokeUp: woke.getTime(), date: localDateKey(woke) };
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
