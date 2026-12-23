/** Timing for practices: a clock that can pause, and breathing patterns. */
import React from "react";

export interface PracticeClock {
  /** Position in the practice, in seconds. */
  readonly elapsed: number;
  /** Seconds really spent on it: pausing and skipping ahead do not count. */
  readonly practised: () => number;
  readonly isRunning: boolean;
  readonly toggle: () => void;
  readonly restart: () => void;
  readonly skip: (seconds: number) => void;
}

const TICK_MS = 250;

/**
 * Counts up to `length` seconds, then calls `onDone` once.
 *
 * Reads the time instead of counting ticks: browsers slow timers down in tabs
 * that are not showing, and phones stop them.
 */
export function usePracticeClock(
  length: number,
  onDone: () => void,
  startRunning = false,
): PracticeClock {
  const [elapsed, setElapsed] = React.useState(0);
  const [isRunning, setIsRunning] = React.useState(startRunning);
  const position = React.useRef(0);
  const practised = React.useRef(0);
  /** Brings both up to this moment. Does nothing while paused. */
  const advance = React.useRef<() => void>(() => undefined);
  const done = React.useRef(false);
  const latestOnDone = React.useRef(onDone);
  latestOnDone.current = onDone;

  React.useEffect(() => {
    if (!isRunning) return undefined;
    let last = Date.now();
    advance.current = (): void => {
      const now = Date.now();
      const step = Math.min((now - last) / 1000, length - position.current);
      last = now;
      position.current += step;
      practised.current += step;
    };
    const timer = setInterval(() => {
      advance.current();
      setElapsed(position.current);
      if (position.current >= length && !done.current) {
        done.current = true;
        setIsRunning(false);
        latestOnDone.current();
      }
    }, TICK_MS);
    return () => {
      clearInterval(timer);
      advance.current();
      advance.current = () => undefined;
    };
  }, [isRunning, length]);

  const moveTo = (seconds: number): void => {
    position.current = Math.max(0, Math.min(length, seconds));
    setElapsed(position.current);
  };

  return {
    elapsed,
    practised: () => {
      advance.current();
      return practised.current;
    },
    isRunning,
    toggle: () => setIsRunning((running) => !running),
    restart: () => {
      done.current = false;
      moveTo(0);
      setIsRunning(true);
    },
    skip: (seconds) => moveTo(position.current + seconds),
  };
}

export type BreathingPhase = "inhale" | "hold" | "exhale";

export interface BreathingPattern {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly phases: readonly { readonly phase: BreathingPhase; readonly seconds: number }[];
  readonly cycles: number;
}

export const BREATHING_PATTERNS: readonly BreathingPattern[] = [
  {
    id: "breath-478",
    title: "4-7-8 breathing",
    description: "In for 4, hold for 7, out for 8. For winding down.",
    phases: [
      { phase: "inhale", seconds: 4 },
      { phase: "hold", seconds: 7 },
      { phase: "exhale", seconds: 8 },
    ],
    cycles: 8,
  },
  {
    id: "box",
    title: "Box breathing",
    description: "Four equal counts of 4. For steadying yourself.",
    phases: [
      { phase: "inhale", seconds: 4 },
      { phase: "hold", seconds: 4 },
      { phase: "exhale", seconds: 4 },
      { phase: "hold", seconds: 4 },
    ],
    cycles: 10,
  },
  {
    id: "even",
    title: "Even breathing",
    description: "In for 5, out for 5, with no holding. The gentlest one.",
    phases: [
      { phase: "inhale", seconds: 5 },
      { phase: "exhale", seconds: 5 },
    ],
    cycles: 18,
  },
];

export const findPattern = (id?: string): BreathingPattern =>
  BREATHING_PATTERNS.find((pattern) => pattern.id === id) ?? BREATHING_PATTERNS[0]!;

const cycleSeconds = (pattern: BreathingPattern): number =>
  pattern.phases.reduce((sum, { seconds }) => sum + seconds, 0);

export const patternSeconds = (pattern: BreathingPattern): number =>
  cycleSeconds(pattern) * pattern.cycles;

/** Where in the pattern someone is after `elapsed` seconds. */
export function breathAt(
  pattern: BreathingPattern,
  elapsed: number,
): { cycle: number; phase: BreathingPhase; phaseSeconds: number; remaining: number } {
  const perCycle = cycleSeconds(pattern);
  const total = perCycle * pattern.cycles;
  // At the very end, stay on the last breath instead of starting another.
  const time = Math.min(elapsed, total - 0.001);
  let within = time % perCycle;
  const cycle = Math.floor(time / perCycle) + 1;
  for (const { phase, seconds } of pattern.phases) {
    if (within < seconds) {
      return { cycle, phase, phaseSeconds: seconds, remaining: Math.ceil(seconds - within) };
    }
    within -= seconds;
  }
  throw new Error("A breathing pattern needs at least one phase");
}
