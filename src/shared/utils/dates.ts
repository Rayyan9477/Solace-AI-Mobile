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
