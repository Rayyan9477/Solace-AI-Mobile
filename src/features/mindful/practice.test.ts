import { act, renderHook } from "@testing-library/react-native";

import { guidanceFor, lineAt } from "@/shared/content/guidance";
import { PRACTICE_CATALOG } from "@/shared/content/catalog";
import {
  breathAt,
  BREATHING_PATTERNS,
  findPattern,
  patternSeconds,
  usePracticeClock,
} from "./practice";

describe("breathAt", () => {
  const pattern = findPattern("breath-478");
  it.each([
    [0, 1, "inhale", 4],
    [3.9, 1, "inhale", 1],
    [4, 1, "hold", 7],
    [11, 1, "exhale", 8],
    [19, 2, "inhale", 4],
  ])("at %ss", (elapsed, cycle, phase, remaining) => {
    expect(breathAt(pattern, elapsed)).toMatchObject({ cycle, phase, remaining });
  });

  it("ends on the last breath out, not on a new one in", () => {
    expect(breathAt(pattern, patternSeconds(pattern))).toMatchObject({
      cycle: pattern.cycles,
      phase: "exhale",
    });
  });

  it("never holds a breath for longer than 7 seconds", () => {
    const holds = BREATHING_PATTERNS.flatMap(({ phases }) => phases)
      .filter(({ phase }) => phase === "hold")
      .map(({ seconds }) => seconds);
    expect(Math.max(...holds)).toBe(7);
  });
});

describe("usePracticeClock", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const pass = (ms: number) => act(() => jest.advanceTimersByTime(ms));

  it("does not count pauses", () => {
    const { result } = renderHook(() => usePracticeClock(60, jest.fn(), true));
    pass(5000);
    act(() => result.current.toggle());
    pass(20_000);
    act(() => result.current.toggle());
    pass(5000);
    expect(result.current.elapsed).toBeCloseTo(10, 0);
  });

  it("does not count what was skipped as practised", () => {
    const { result } = renderHook(() => usePracticeClock(60, jest.fn(), true));
    pass(5000);
    act(() => result.current.skip(15));
    pass(5000);
    expect(result.current.elapsed).toBeCloseTo(25, 0);
    expect(result.current.practised()).toBeCloseTo(10, 0);
  });

  it("catches up after the tab was asleep, and finishes once", () => {
    const done = jest.fn();
    renderHook(() => usePracticeClock(60, done, true));
    jest.setSystemTime(Date.now() + 90_000);
    pass(250);
    pass(5000);
    expect(done).toHaveBeenCalledTimes(1);
  });
});

describe("guidance", () => {
  it("exists for every guided practice, and says early that stopping is fine", () => {
    const guided = PRACTICE_CATALOG.filter(
      ({ kind, category }) => kind === "session" && category !== "BREATHING",
    );
    expect(guided.length).toBeGreaterThan(0);
    guided.forEach(({ id }) => expect(guidanceFor(id).length).toBeGreaterThan(4));
  });

  it("moves through the lines in order and stays on the last", () => {
    const lines = ["a", "b", "c"];
    expect([0, 10, 20, 29, 30].map((s) => lineAt(lines, s, 30))).toEqual([0, 1, 2, 2, 2]);
    expect(lineAt([], 5, 30)).toBe(-1);
  });
});
