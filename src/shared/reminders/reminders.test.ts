import { REMINDER_CONTENT } from "./content";
import { defaultReminders, dueToday, parseReminders, type Reminder } from "./reminders";

const mood = (over: Partial<Reminder> = {}): Reminder => ({
  enabled: true, hour: 18, kind: "mood", minute: 0, since: 0, ...over,
});
const at = (hour: number, minute = 0, day = 24): Date => new Date(2026, 11, day, hour, minute);

it("starts with everything off", () => {
  expect(defaultReminders().some(({ enabled }) => enabled)).toBe(false);
  expect(dueToday(defaultReminders(), at(23, 59))).toEqual([]);
});

it("is due at its time, not a minute before, and not yesterday's", () => {
  expect(dueToday([mood()], at(17, 59))).toEqual([]);
  expect(dueToday([mood()], at(18))).toEqual([
    { dueAt: at(18).getTime(), id: "mood:2026-12-24:18:0", kind: "mood" },
  ]);
  expect(dueToday([mood()], at(0, 5, 25))).toEqual([]);
});

it("keeps one identity all day, and a new one when it is moved", () => {
  const id = (reminder: Reminder, now: Date) => dueToday([reminder], now)[0]?.id;
  expect(id(mood(), at(18))).toBe(id(mood(), at(23)));
  expect(id(mood(), at(23))).not.toBe(id(mood({ hour: 19 }), at(23)));
  expect(id(mood(), at(18))).not.toBe(id(mood(), at(18, 0, 25)));
});

it("does not nag about a time that had passed when it was switched on", () => {
  const late = mood({ since: at(20).getTime() });
  expect(dueToday([late], at(20, 1))).toEqual([]);
  expect(dueToday([late], at(18, 0, 25))).toHaveLength(1);
});

it("keeps to the clock on the wall when the clocks change", () => {
  // Jest runs in the machine's zone; every zone with a change has it on some day of the year.
  for (let day = 0; day < 366; day += 1) {
    const now = new Date(2026, 0, 1 + day, 9, 0);
    const [due] = dueToday([mood({ hour: 9 })], now);
    expect(due?.dueAt).toBe(now.getTime());
  }
});

it("survives anything that might be stored", () => {
  for (const stored of [null, "", "nonsense", "{}", "[null]", '[{"kind":"mood","hour":25,"minute":0,"enabled":true}]']) {
    expect(parseReminders(stored)).toEqual(defaultReminders());
  }
  expect(parseReminders(JSON.stringify([mood()])).find(({ kind }) => kind === "mood")).toEqual(mood());
});

it("says nothing personal where others may read it", () => {
  for (const { notification } of Object.values(REMINDER_CONTENT)) {
    expect(notification).not.toMatch(/mood|journal|therap|anxi|depress|crisis|mental|feel|streak|miss/i);
  }
});
