/** Which reminders there are, and when one is due. No clock, no storage. */
import { localDateKey } from "../utils/dates";

export const REMINDER_KINDS = ["mood", "journal", "practice", "sleep"] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export interface Reminder {
  readonly kind: ReminderKind;
  readonly enabled: boolean;
  /** Local time, 0 to 23. */
  readonly hour: number;
  readonly minute: number;
  /** When it was last switched on or moved. Nothing before that is due. */
  readonly since: number;
}

export interface DueReminder {
  /** The same all day in every tab, so that none is given twice. */
  readonly id: string;
  readonly kind: ReminderKind;
  readonly dueAt: number;
}

export const REMINDERS_KEY = "reminders";

const DEFAULT_TIMES: Readonly<Record<ReminderKind, readonly [number, number]>> = {
  journal: [20, 0],
  mood: [18, 0],
  practice: [12, 30],
  sleep: [22, 0],
};

export const defaultReminders = (): Reminder[] =>
  REMINDER_KINDS.map((kind) => ({
    enabled: false,
    hour: DEFAULT_TIMES[kind][0],
    kind,
    minute: DEFAULT_TIMES[kind][1],
    since: 0,
  }));

const isWithin = (value: unknown, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;

/** Always one of each kind, whatever is stored. */
export function parseReminders(stored: string | null | undefined): Reminder[] {
  let saved: unknown;
  try {
    saved = JSON.parse(stored ?? "[]");
  } catch {
    saved = [];
  }
  const entries: Partial<Reminder>[] = Array.isArray(saved) ? saved : [];
  return defaultReminders().map((fallback) => {
    const entry = entries.find((candidate) => candidate?.kind === fallback.kind);
    if (!entry || !isWithin(entry.hour, 23) || !isWithin(entry.minute, 59)) return fallback;
    return {
      ...fallback,
      enabled: entry.enabled === true,
      hour: entry.hour,
      minute: entry.minute,
      since: typeof entry.since === "number" ? entry.since : 0,
    };
  });
}

/**
 * Today's reminders whose time has come. Yesterday's are left alone: coming
 * back after a while should not feel like a list of things not done.
 */
export function dueToday(reminders: readonly Reminder[], now: Date): DueReminder[] {
  return reminders.flatMap(({ enabled, hour, kind, minute, since }) => {
    if (!enabled) return [];
    const dueAt = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      hour,
      minute,
    ).getTime();
    if (dueAt > now.getTime() || dueAt < since) return [];
    return [{ dueAt, id: `${kind}:${localDateKey(now)}:${hour}:${minute}`, kind }];
  });
}
