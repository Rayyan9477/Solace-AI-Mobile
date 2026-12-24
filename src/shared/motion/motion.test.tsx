/** The movements themselves, so here they take their real time. */
import React from "react";
import { Platform, StyleSheet } from "react-native";
import { act, render, renderHook } from "@testing-library/react-native";

import { BreathingExerciseActiveScreen } from "@/features/mindful/screens/BreathingExerciseActiveScreen";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { useGlide, useLoop } from "@/shared/motion";

let mockReduced = false;
jest.mock("@/shared/hooks/useReducedMotion", () => {
  const actual = jest.requireActual("@/shared/hooks/useReducedMotion");
  return { useReducedMotion: jest.fn(() => mockReduced), actual };
});

// Elsewhere in the tests `Animated` is swapped for one that skips to the end.
jest.mock("react-native/Libraries/Animated/AnimatedMock", () =>
  jest.requireActual("react-native/Libraries/Animated/AnimatedImplementation"),
);

const now = (value: unknown): number => (value as { __getValue: () => number }).__getValue();
const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

beforeEach(() => {
  mockReduced = false;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe("useGlide", () => {
  it("takes its time, and is there at once without any", () => {
    const { result, rerender } = renderHook(
      (props: { to: number; duration: number }) =>
        useGlide(props.to, { from: 0, duration: props.duration }),
      { initialProps: { to: 10, duration: 1000 } },
    );
    wait(500);
    expect(now(result.current)).toBeGreaterThan(2);
    expect(now(result.current)).toBeLessThan(8);
    wait(600);
    expect(now(result.current)).toBe(10);
    rerender({ to: 4, duration: 0 });
    expect(now(result.current)).toBe(4);
  });
});

describe("useLoop", () => {
  const swing = { from: 1, to: 2, duration: 1000, andBack: true };

  it("goes there and back again and again, and rests when turned off", () => {
    const { result, rerender } = renderHook((isOn: boolean) => useLoop(isOn, swing), {
      initialProps: true,
    });
    for (let round = 0; round < 3; round += 1) {
      wait(1000);
      expect(now(result.current)).toBeGreaterThan(1.9);
      wait(1000);
      expect(now(result.current)).toBeLessThan(1.1);
    }
    wait(700);
    rerender(false);
    expect(now(result.current)).toBe(1);
    wait(3000);
    expect(now(result.current)).toBe(1);
  });

  it("leaves nothing running once the page is gone", () => {
    const { unmount } = renderHook(() => useLoop(true, { ...swing, delay: 200 }));
    wait(1500);
    unmount();
    wait(100);
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe("the breathing orb", () => {
  const screen = (phase: "inhale" | "hold" | "exhale", cycle: number, isPaused = false) => (
    <BreathingExerciseActiveScreen
      currentPhase={phase}
      currentCycle={cycle}
      phaseSeconds={4}
      isPaused={isPaused}
      onClose={jest.fn()}
      onTogglePause={jest.fn()}
      onRestart={jest.fn()}
      onSettings={jest.fn()}
    />
  );
  const size = (tree: ReturnType<typeof render>): number => {
    let node = tree.getByTestId("instruction-text", { includeHiddenElements: true }).parent;
    while (node && !StyleSheet.flatten(node.props.style)?.transform) node = node.parent;
    const [{ scale }] = StyleSheet.flatten(node!.props.style).transform as [{ scale: unknown }];
    return typeof scale === "number" ? scale : now(scale);
  };

  it("is still in step with the words after many minutes", () => {
    const tree = render(screen("inhale", 1));
    for (let cycle = 1; cycle <= 25; cycle += 1) {
      tree.rerender(screen("inhale", cycle));
      wait(4000);
      expect(size(tree)).toBeCloseTo(1, 2);
      tree.rerender(screen("hold", cycle));
      wait(4000);
      expect(size(tree)).toBeCloseTo(1, 2);
      tree.rerender(screen("exhale", cycle));
      wait(4000);
      expect(size(tree)).toBeCloseTo(0.72, 2);
    }
  });

  it("stops where it is on pause", () => {
    const tree = render(screen("inhale", 1));
    wait(2000);
    tree.rerender(screen("inhale", 1, true));
    const paused = size(tree);
    wait(5000);
    expect(size(tree)).toBe(paused);
    expect(paused).toBeLessThan(0.95);
  });

  it("stays full and still for someone who wants less motion", () => {
    mockReduced = true;
    const tree = render(screen("exhale", 1));
    expect(size(tree)).toBe(1);
    wait(4000);
    expect(size(tree)).toBe(1);
  });
});

describe("less motion in a browser", () => {
  const os = Platform.OS;
  afterEach(() => {
    Platform.OS = os;
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  it("is known on the first render, before anything can start moving", () => {
    Platform.OS = "web";
    window.matchMedia = (() => ({ matches: true })) as unknown as typeof window.matchMedia;
    const { actual } = jest.requireMock("@/shared/hooks/useReducedMotion") as {
      actual: { useReducedMotion: typeof useReducedMotion };
    };
    const seen: boolean[] = [];
    renderHook(() => seen.push(actual.useReducedMotion()));
    expect(seen[0]).toBe(true);
  });
});
