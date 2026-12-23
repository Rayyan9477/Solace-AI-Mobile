/**
 * SleepDashboardScreen Tests — prototype v4.2 #11
 */

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";

import { SleepDashboardScreen } from "./SleepDashboardScreen";

const baseProps = {
  onBack: jest.fn(),
  onLogSleep: jest.fn(),
  onMore: jest.fn(),
};

function renderScreen(overrides: Record<string, unknown> = {}) {
  return render(<SleepDashboardScreen {...baseProps} {...overrides} />);
}

// ---------------------------------------------------------------------------
// Truthfulness contract (Phase 1, 2026-07-27)
//
// This screen shipped a complete fabricated night: `DEFAULT_ENTRY` claimed
// 7h 48m, 86% quality, an 11:14 PM → 7:02 AM schedule and a full stage
// breakdown (deep 112 / core 225 / REM 66 / awake 65), plus `DEFAULT_HISTORY`
// with seven days of invented hours. Nothing in the app can write a sleep
// entry — `sleep.create()` has zero call sites — so EVERY user saw exactly
// this as their own sleep data.
//
// Rule: a screen must never invent user data.
// ---------------------------------------------------------------------------

describe("SleepDashboardScreen — truthfulness with no data", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows an empty state instead of a fabricated night", () => {
    const { getByTestId, queryByTestId } = renderScreen();
    expect(getByTestId("sleep-empty-state")).toBeTruthy();
    expect(queryByTestId("duration-display")).toBeNull();
  });

  it("does not claim a sleep-quality percentage", () => {
    const { queryByTestId } = renderScreen();
    expect(queryByTestId("quality-text")).toBeNull();
  });

  it("does not render a fabricated hypnogram", () => {
    const { queryByTestId } = renderScreen();
    expect(queryByTestId("sleep-stages-card")).toBeNull();
    expect(queryByTestId("sleep-stages-bar")).toBeNull();
  });

  it("does not render seven invented days of history", () => {
    const { queryByTestId } = renderScreen();
    expect(queryByTestId("weekly-history-card")).toBeNull();
  });

  it("keeps the log-sleep CTA so the empty state is actionable", () => {
    const onLogSleep = jest.fn();
    const { getByTestId } = renderScreen({ onLogSleep });
    fireEvent.press(getByTestId("log-sleep-button"));
    expect(onLogSleep).toHaveBeenCalledTimes(1);
  });
});


// A night the test supplies explicitly. Nothing in these tests may depend on
// the screen inventing data — that is the Phase 1 truthfulness contract.
const LOGGED_NIGHT = {
  durationMinutes: 7 * 60 + 48,
  quality: 4,
  bedtime: "11:14 PM",
  wakeTime: "7:02 AM",
  stages: { deep: 112, core: 225, rem: 66, awake: 65 },
};

const LOGGED_HISTORY = [
  { label: "M", hours: 5.2 },
  { label: "T", hours: 6.8 },
  { label: "W", hours: 7.4 },
  { label: "T", hours: 6.5 },
  { label: "F", hours: 7.8 },
  { label: "S", hours: 8.1 },
  { label: "S", hours: 7.8, isToday: true },
];

/** Render with a real logged night + history supplied. */
function renderWithNight(overrides: Record<string, unknown> = {}) {
  return render(
    <SleepDashboardScreen
      {...baseProps}
      lastNight={LOGGED_NIGHT}
      weekHistory={LOGGED_HISTORY}
      {...overrides}
    />,
  );
}

describe("SleepDashboardScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the screen container", () => {
    const { getByTestId } = renderScreen();
    expect(getByTestId("sleep-dashboard-screen")).toBeTruthy();
  });

  it("renders the night-sky gradient backdrop", () => {
    const { getByTestId } = renderScreen();
    expect(getByTestId("night-sky-gradient")).toBeTruthy();
  });

  it("renders the decorative star field", () => {
    const { UNSAFE_root } = renderScreen();
    const found = UNSAFE_root.findAll(
      (n: { props: { testID?: string } }) => n.props.testID === "star-field",
    );
    expect(found.length).toBeGreaterThan(0);
  });

  it("renders the back button with a11y", () => {
    const { getByTestId } = renderScreen();
    const back = getByTestId("back-button");
    expect(back.props.accessibilityRole).toBe("button");
    expect(back.props.accessibilityLabel).toBe("Go back");
  });

  it("invokes onBack when back pressed", () => {
    const onBack = jest.fn();
    const { getByTestId } = renderScreen({ onBack });
    fireEvent.press(getByTestId("back-button"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("renders the more options button", () => {
    const { getByTestId } = renderScreen();
    expect(getByTestId("more-button").props.accessibilityRole).toBe("button");
  });

  it("invokes onMore when more pressed", () => {
    const onMore = jest.fn();
    const { getByTestId } = renderScreen({ onMore });
    fireEvent.press(getByTestId("more-button"));
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it("renders the duration display from supplied data", () => {
    const { getByTestId } = renderWithNight();
    expect(getByTestId("duration-display").props.accessibilityLabel).toBe(
      "7 hours 48 minutes",
    );
  });

  it("renders custom duration", () => {
    const { getByTestId } = renderScreen({
      lastNight: {
        durationMinutes: 6 * 60 + 12,
        quality: 4,
        bedtime: "12:00 AM",
        wakeTime: "6:12 AM",
        stages: { deep: 60, core: 200, rem: 50, awake: 62 },
      },
    });
    expect(getByTestId("duration-display").props.accessibilityLabel).toBe(
      "6 hours 12 minutes",
    );
  });

  it("renders the quality text when a night is supplied", () => {
    const { getByTestId } = renderWithNight();
    expect(getByTestId("quality-text")).toBeTruthy();
  });

  it("renders the Sleep stages card when a night is supplied", () => {
    const { getByTestId } = renderWithNight();
    expect(getByTestId("sleep-stages-card")).toBeTruthy();
    expect(getByTestId("sleep-stages-bar")).toBeTruthy();
  });

  it("renders the weekly history card when history is supplied", () => {
    const { getByTestId } = renderWithNight();
    expect(getByTestId("weekly-history-card")).toBeTruthy();
  });

  it("renders the log sleep CTA", () => {
    const { getByTestId } = renderScreen();
    expect(getByTestId("log-sleep-button")).toBeTruthy();
  });

  it("invokes onLogSleep when CTA pressed", () => {
    const onLogSleep = jest.fn();
    const { getByTestId } = renderScreen({ onLogSleep });
    fireEvent.press(getByTestId("log-sleep-button"));
    expect(onLogSleep).toHaveBeenCalledTimes(1);
  });

  it("displays the section title 'Sleep stages'", () => {
    const { getByText } = renderWithNight();
    expect(getByText("Sleep stages")).toBeTruthy();
  });

  it("displays the section title '7-day history'", () => {
    const { getByText } = renderWithNight();
    expect(getByText("7-day history")).toBeTruthy();
  });

  it("averages only the nights that were logged", () => {
    const { getByText } = renderWithNight({
      weekHistory: [8, 6, 0, 0, 0, 0, 0].map((hours, index) => ({
        label: "MTWTFSS"[index]!,
        hours,
      })),
    });
    expect(getByText(/7\.0h/)).toBeTruthy();
  });

  it("shows no sleep stages for a night nobody measured", () => {
    const { queryByTestId } = renderScreen({
      lastNight: { durationMinutes: 400, bedtime: "11:00 PM", wakeTime: "5:40 AM" },
    });
    expect(queryByTestId("sleep-stages-card")).toBeNull();
    expect(queryByTestId("quality-text")).toBeNull();
  });

  it("renders the bedtime / wake schedule mono caption", () => {
    const { getByText } = renderWithNight();
    expect(getByText("11:14 PM — 7:02 AM")).toBeTruthy();
  });

  it("touch targets meet 44pt", () => {
    const { getByTestId } = renderScreen();
    for (const id of ["back-button", "more-button"]) {
      const node = getByTestId(id);
      const flat = Object.assign({}, ...[].concat(node.props.style));
      expect(flat.minHeight).toBeGreaterThanOrEqual(44);
      expect(flat.minWidth).toBeGreaterThanOrEqual(44);
    }
  });

  it("does not contain Freud branding", () => {
    const { queryByText } = renderScreen();
    expect(queryByText(/freud/i)).toBeNull();
  });

  it("disables more button when onMore is undefined", () => {
    const { getByTestId } = render(
      <SleepDashboardScreen onBack={jest.fn()} onLogSleep={jest.fn()} />,
    );
    expect(getByTestId("more-button").props.accessibilityState?.disabled).toBe(
      true,
    );
  });
});
