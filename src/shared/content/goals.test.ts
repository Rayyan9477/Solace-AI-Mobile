import { parseGoals, practicesFor } from "./goals";

const ids = (...goals: Parameters<typeof practicesFor>[0]) =>
  practicesFor(goals).map(({ id }) => id);

it("puts the best practice of every goal before the second best of any", () => {
  expect(ids("sleep", "focus")).toEqual(["wind-down", "noting", "breath-478"]);
});

it("always has three different ones, goals or not", () => {
  expect(ids()).toEqual(["breath-478", "body-scan", "loving-kindness"]);
  expect(new Set(ids("anxiety", "stress")).size).toBe(3);
});

it("reads back only goals it knows", () => {
  expect(parseGoals('["sleep","toString","gone"]')).toEqual(["sleep"]);
  expect(parseGoals("not json")).toEqual([]);
  expect(parseGoals(null)).toEqual([]);
});
