/** Calendar-day helpers, always in the user's own time zone. */

/** `YYYY-MM-DD` for the local day containing `time`. */
export function localDateKey(time: number | Date): string {
  const date = new Date(time);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Consecutive days up to today, or up to yesterday if today is still open. */
export function countStreak(times: readonly number[], now = new Date()): number {
  const days = new Set(times.map(localDateKey));
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  if (!days.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(localDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/** Noon of the day `YYYY-MM-DD`: an hour more or less never changes the day. */
export function dayFromKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year!, month! - 1, day!, 12);
}

/** The day `days` later, or earlier when negative, as `YYYY-MM-DD`. */
export function addDays(key: string, days: number): string {
  const day = dayFromKey(key);
  day.setDate(day.getDate() + days);
  return localDateKey(day);
}

/** One way to write a day everywhere: Today, Yesterday, Dec 24, Dec 24, 2025. */
export function formatDay(time: number | Date, now = new Date()): string {
  const date = new Date(time);
  const key = localDateKey(date);
  if (key === localDateKey(now)) return "Today";
  if (key === addDays(localDateKey(now), -1)) return "Yesterday";
  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

/** "9:05 PM", or "21:05" where that is usual. */
export function formatTime(time: number | Date): string {
  return new Date(time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** The same for a time of day that belongs to no date. */
export const formatClock = (hours: number, minutes: number): string =>
  formatTime(new Date(2000, 0, 1, hours, minutes));

/** "6 h 12 min", "8 h", "45 min". */
export function formatDuration(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  if (hours === 0) return `${rest} min`;
  return `${hours} h${rest ? ` ${rest} min` : ""}`;
}
