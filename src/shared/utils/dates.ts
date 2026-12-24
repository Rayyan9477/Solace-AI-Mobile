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
