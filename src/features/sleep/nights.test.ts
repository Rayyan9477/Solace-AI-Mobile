import type { SleepEntry } from "@/shared/data/types";
import { averageBedtime, lastNight, minutesSlept } from "./nights";

const now = new Date(2026, 5, 10, 9, 0);
const h = (hours: number, minutes = 0) => ({ hours, minutes });

it("puts an evening bedtime on the day before", () => {
  const night = lastNight(h(23), h(7), now);
  expect(new Date(night.bedtime)).toEqual(new Date(2026, 5, 9, 23, 0));
  expect(night.date).toBe("2026-06-10");
  expect(minutesSlept(night)).toBe(480);
});

it("keeps a bedtime after midnight on the same day", () => {
  expect(minutesSlept(lastNight(h(1, 30), h(7), now))).toBe(330);
});

it("never records a morning that has not happened", () => {
  const night = lastNight(h(23), h(10), now);
  expect(night.date).toBe("2026-06-09");
  expect(night.wokeUp).toBeLessThan(now.getTime());
});

it("averages bedtimes either side of midnight", () => {
  const bed = (day: number, hours: number, minutes: number) =>
    ({ bedtime: new Date(2026, 5, day, hours, minutes).getTime() }) as SleepEntry;
  expect(averageBedtime([bed(1, 23, 30), bed(3, 0, 30)])).toEqual(h(0));
  expect(averageBedtime([])).toBeNull();
});
