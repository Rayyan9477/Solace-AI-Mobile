import type { MoodEntry, MoodLevel, SleepEntry } from "@/shared/data/types";
import { countStreak, localDateKey } from "@/shared/utils/dates";
import { findMoodPatterns, hourAxis } from "./moodPatterns";

const base = { syncStatus: "pending" as const, updatedAt: 0 };
const at = (day: number, hour = 12): number => new Date(2026, 5, day, hour).getTime();
const mood = (day: number, level: number, ...influences: string[]): MoodEntry => ({
  ...base,
  id: `m${day}-${level}`,
  level: level as MoodLevel,
  influences,
  createdAt: at(day),
});
const night = (day: number, hours: number): SleepEntry => ({
  ...base,
  id: `s${day}`,
  bedtime: at(day, 7) - hours * 3_600_000,
  wokeUp: at(day, 7),
  date: localDateKey(at(day)),
});

describe("findMoodPatterns", () => {
  it("claims nothing when there is nothing", () => {
    expect(findMoodPatterns([], [])).toEqual({
      daysLogged: 0,
      sleepPairs: [],
      sleepDifference: null,
      differences: [],
    });
  });

  it("claims nothing from a couple of days, however striking", () => {
    const moods = [mood(1, 5, "exercise"), mood(2, 5, "exercise"), mood(3, 1), mood(4, 1)];
    expect(findMoodPatterns(moods, []).differences).toEqual([]);
  });

  it("reports an influence once each side has a week of days", () => {
    const six = [1, 2, 3, 4, 5, 6].map((d) => mood(d, 5, "exercise"));
    const others = [8, 9, 10, 11, 12, 13, 14].map((d) => mood(d, 2));
    expect(findMoodPatterns([...six, ...others], []).differences).toEqual([]);
    const moods = [...six, mood(7, 5, "exercise"), ...others];
    expect(findMoodPatterns(moods, []).differences).toEqual([
      { subject: "exercise", kind: "influence", withAverage: 5, withoutAverage: 2, days: 7 },
    ]);
  });

  it("ignores a difference too small to mean anything", () => {
    const moods = [1, 2, 3, 4, 5, 6].map((d) => mood(d, d === 1 ? 4 : 3, ...(d < 4 ? ["work"] : [])));
    expect(findMoodPatterns(moods, []).differences).toEqual([]);
  });

  it("counts a day once, however many moods were logged on it", () => {
    const result = findMoodPatterns([mood(1, 1), mood(1, 5)], [night(1, 8)]);
    expect(result.daysLogged).toBe(1);
    expect(result.sleepPairs).toEqual([expect.objectContaining({ hours: 8, mood: 3 })]);
  });

  it("finds next to nothing in moods that come and go by chance", () => {
    // The same made-up people every time: 200 of them, 60 days each.
    let seed = 7;
    const random = (): number => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    const tags = ["work", "sleep", "family", "food", "friends"];
    let told = 0;
    for (let person = 0; person < 200; person += 1) {
      const moods = Array.from({ length: 60 }, (_, day) =>
        mood(day + 1, 1 + Math.floor(random() * 5), ...tags.filter(() => random() < 0.3)),
      );
      if (findMoodPatterns(moods, []).differences.length > 0) told += 1;
    }
    expect(told).toBeLessThan(20);
  });

  it("compares long and short nights", () => {
    const [good, bad] = [[1, 2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12, 13, 14]];
    const moods = good!.map((d) => mood(d, 4)).concat(bad!.map((d) => mood(d, 2)));
    const nights = good!.map((d) => night(d, 8)).concat(bad!.map((d) => night(d, 5)));
    expect(findMoodPatterns(moods, nights).sleepDifference).toEqual({ long: 4, short: 2 });
  });

  it.each([
    ["similar nights", [7, 7.2], { from: 5, to: 10 }],
    ["very different ones", [1.5, 15], { from: 1, to: 15 }],
    ["next to no sleep", [0, 0.5], { from: 0, to: 4 }],
  ])("draws the hours around %s", (_name, hours, expected) => {
    const axis = hourAxis(hours.map((h) => ({ date: "2026-06-01", hours: h, mood: 3 })));
    expect(axis).toMatchObject(expected);
    expect(axis.hours.length).toBeLessThanOrEqual(7);
    expect(Math.max(...axis.hours)).toBeLessThanOrEqual(axis.to);
  });
});

describe("countStreak", () => {
  const now = new Date(2026, 5, 10, 9);
  it("does not break in the morning before today's entry", () => {
    expect(countStreak([at(8), at(9)], now)).toBe(2);
  });
  it("counts today, and one day once", () => {
    expect(countStreak([at(10, 8), at(10, 7), at(9)], now)).toBe(2);
  });
  it("is zero after a missed day", () => {
    expect(countStreak([at(8)], now)).toBe(0);
  });
});
