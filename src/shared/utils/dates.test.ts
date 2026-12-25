/** Also run as `npm run test:zones`, far from where it was written. */
import { addDays, countStreak, dayFromKey, formatDay, localDateKey, formatClock, formatDuration } from "./dates";

/** Every day of two years, so that whatever zone this runs in, its clock changes are in it. */
const DAYS = Array.from({ length: 730 }, (_, i) =>
  new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
);
const on = (key: string, hours: number, minutes = 0): Date => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year!, month! - 1, day!, hours, minutes);
};

it("is run where clocks change, when a zone is named for that", () => {
  if (!process.env.TZ?.includes("/")) return;
  const offsets = new Set(DAYS.map((key) => dayFromKey(key).getTimezoneOffset()));
  expect(offsets.size).toBe(2);
});

it("gives a day one name from just after midnight to just before the next", () => {
  for (const key of DAYS) {
    expect([on(key, 0, 1), on(key, 12), on(key, 23, 59)].map((t) => localDateKey(t))).toEqual([
      key, key, key,
    ]);
    expect(localDateKey(dayFromKey(key))).toBe(key);
  }
});

it("steps one day at a time, over every change of clocks, month and year", () => {
  for (let i = 1; i < DAYS.length; i += 1) {
    expect(addDays(DAYS[i - 1]!, 1)).toBe(DAYS[i]);
    expect(addDays(DAYS[i]!, -1)).toBe(DAYS[i - 1]);
  }
  expect(addDays(DAYS[0]!, 729)).toBe(DAYS[729]);
});

it("counts a streak of entries made late at night and early in the morning", () => {
  const times = DAYS.map((key, i) => on(key, i % 2 ? 23 : 0, i % 2 ? 55 : 5).getTime());
  for (let i = 0; i < DAYS.length; i += 1) {
    const sofar = times.slice(0, i + 1);
    expect(countStreak(sofar, on(DAYS[i]!, 23, 59))).toBe(i + 1);
    // The next morning, before anything was logged, it still stands.
    expect(countStreak(sofar, on(addDays(DAYS[i]!, 1), 0, 1))).toBe(i + 1);
    expect(countStreak(sofar, on(addDays(DAYS[i]!, 2), 0, 1))).toBe(0);
  }
});

it("calls the day before Yesterday, also just after midnight", () => {
  for (let i = 1; i < DAYS.length; i += 1) {
    const now = on(DAYS[i]!, 0, 5);
    expect(formatDay(on(DAYS[i]!, 0, 1), now)).toBe("Today");
    expect(formatDay(on(DAYS[i - 1]!, 23, 59), now)).toBe("Yesterday");
  }
});

describe("times and durations in words", () => {
  it.each([[0, "0 min"], [45, "45 min"], [60, "1 h"], [372, "6 h 12 min"]])("%i minutes", (minutes, words) => {
    expect(formatDuration(minutes)).toBe(words);
  });

  it("writes a time of day without a leading zero", () => {
    expect(formatClock(18, 5).replace(/\s/g, " ")).toBe("6:05 PM");
  });
});
