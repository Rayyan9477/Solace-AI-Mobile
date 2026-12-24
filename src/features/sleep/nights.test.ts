import type { SleepEntry } from "@/shared/data/types";
import { averageBedtime, minutesSlept, nightEnding, nightToLog } from "./nights";

const h = (hours: number, minutes = 0) => ({ hours, minutes });
const DATE = "2026-06-10";

it("puts an evening bedtime on the day before", () => {
  const night = nightEnding(DATE, h(23), h(7));
  expect(new Date(night.bedtime)).toEqual(new Date(2026, 5, 9, 23, 0));
  expect(night.date).toBe(DATE);
  expect(minutesSlept(night)).toBe(480);
});

it("keeps a bedtime after midnight on the same day", () => {
  expect(minutesSlept(nightEnding(DATE, h(1, 30), h(7)))).toBe(330);
});

it("starts with the night that is just over, and a morning that has been", () => {
  const at = (hours: number, minutes = 0) => nightToLog(new Date(2026, 5, 10, hours, minutes));
  expect(at(9)).toEqual({ date: DATE, wokeUp: h(7) });
  expect(at(6, 33)).toEqual({ date: DATE, wokeUp: h(6, 30) });
  // Still up from the day before.
  expect(at(1)).toEqual({ date: "2026-06-09", wokeUp: h(7) });
});

it("averages bedtimes either side of midnight", () => {
  const bed = (day: number, hours: number, minutes: number) =>
    ({ bedtime: new Date(2026, 5, day, hours, minutes).getTime() }) as SleepEntry;
  expect(averageBedtime([bed(1, 23, 30), bed(3, 0, 30)])).toEqual(h(0));
  expect(averageBedtime([])).toBeNull();
});
