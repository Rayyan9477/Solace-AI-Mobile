import { formatTimeAgo } from "./formatTimeAgo";

const MINUTE = 60_000;
it.each([
  [0, "now"], [3 * MINUTE, "3 min ago"], [59.8 * MINUTE, "1 h ago"], [5 * 60 * MINUTE, "5 h ago"],
  [25 * 60 * MINUTE, "yesterday"], [4 * 1440 * MINUTE, "4 days ago"], [8 * 1440 * MINUTE, "last week"],
  [15 * 1440 * MINUTE, "2 weeks ago"], [-MINUTE, "now"],
])("%i ms ago", (ms, words) => {
  jest.useFakeTimers().setSystemTime(new Date("2026-12-25T12:00:00Z"));
  expect(formatTimeAgo(Date.now() - ms)).toBe(words);
  jest.useRealTimers();
});
