/**
 * SessionSummaryScreen Tests — prototype v4.2 #26 (Sprint 8).
 *
 * Behavior-focused: render, hero, headline, topic card, technique list,
 * small-action card, share, schedule reminder, back-to-home callbacks, a11y.
 */

jest.unmock("@/shared/theme/useTheme");
jest.mock("@/shared/theme/useTheme", () =>
  jest.requireActual("@/shared/theme/useTheme"),
);

import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { ThemeProvider } from "@/shared/theme/useTheme";
import {
  DEFAULT_SMALL_ACTION,
  DEFAULT_TECHNIQUES,
  DEFAULT_TOPIC,
  SessionSummaryScreen,
  type SessionSummaryScreenProps,
} from "./SessionSummaryScreen";

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

const baseProps: SessionSummaryScreenProps = {
  onShare: jest.fn(),
  onScheduleReminder: jest.fn(),
  onBackToHome: jest.fn(),
};

/**
 * A complete session. Lives here, not in the screen: production code must never
 * ship a fallback that invents a clinical record.
 */
const SESSION = {
  firstName: "Rayyan",
  sessionDate: "April 9",
  sessionMinutes: 14,
  topic: DEFAULT_TOPIC,
  techniques: DEFAULT_TECHNIQUES,
  smallAction: DEFAULT_SMALL_ACTION,
};

/** Props for a screen summarising a session that really happened. */
const sessionProps = { ...baseProps, ...SESSION };

describe("SessionSummaryScreen (v4.2 #26)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the screen container", () => {
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen {...baseProps} />,
    );
    expect(getByTestId("session-summary-screen")).toBeTruthy();
  });

  it("renders the mini-header title 'Session complete'", () => {
    const { getByTestId, getByText } = renderWithTheme(
      <SessionSummaryScreen {...baseProps} />,
    );
    expect(getByTestId("mini-header-title")).toBeTruthy();
    expect(getByText("Session complete")).toBeTruthy();
  });

  it("renders the share button with a11y", () => {
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen {...baseProps} />,
    );
    const btn = getByTestId("share-button");
    expect(btn.props.accessibilityRole).toBe("button");
    expect(btn.props.accessibilityLabel).toBe("Share summary");
  });

  it("invokes onShare when share is pressed", () => {
    const onShare = jest.fn();
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen {...baseProps} onShare={onShare} />,
    );
    fireEvent.press(getByTestId("share-button"));
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  it("renders the hero check ring", () => {
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen {...baseProps} />,
    );
    expect(getByTestId("check-hero")).toBeTruthy();
  });

  it("renders the date and minutes bracket", () => {
    const { getByText } = renderWithTheme(
      <SessionSummaryScreen
        {...baseProps}
        sessionDate="April 9"
        sessionMinutes={14}
      />,
    );
    expect(getByText(/APRIL 9/)).toBeTruthy();
    expect(getByText(/14 MIN/)).toBeTruthy();
  });

  it("renders the well-done headline with first name", () => {
    const { getByText } = renderWithTheme(
      <SessionSummaryScreen {...baseProps} firstName="Alex" />,
    );
    expect(getByText("Alex.")).toBeTruthy();
  });

  it("renders the supplied first name", () => {
    const { getByText } = renderWithTheme(
      <SessionSummaryScreen {...sessionProps} />,
    );
    expect(getByText("Rayyan.")).toBeTruthy();
  });

  it("renders the topic card summary", () => {
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen {...sessionProps} />,
    );
    expect(getByTestId("topic-summary")).toBeTruthy();
    expect(getByTestId("topic-summary").props.children).toBe(
      DEFAULT_TOPIC.summary,
    );
  });

  it("renders all default topic tags", () => {
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen {...sessionProps} />,
    );
    DEFAULT_TOPIC.tags.forEach((tag) => {
      expect(getByTestId(`topic-tag-${tag}`)).toBeTruthy();
    });
  });

  it("renders the techniques card with all default techniques", () => {
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen {...sessionProps} />,
    );
    expect(getByTestId("techniques-card")).toBeTruthy();
    DEFAULT_TECHNIQUES.forEach((t) => {
      expect(getByTestId(`technique-${t.id}`)).toBeTruthy();
    });
  });

  it("renders technique name and caption text", () => {
    const { getByText } = renderWithTheme(
      <SessionSummaryScreen {...sessionProps} />,
    );
    expect(getByText("Thought reframing")).toBeTruthy();
    expect(getByText("CBT technique")).toBeTruthy();
    expect(getByText("4-7-8 breathing")).toBeTruthy();
  });

  it("renders the small-action card", () => {
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen {...sessionProps} />,
    );
    expect(getByTestId("small-action-card")).toBeTruthy();
  });

  it("renders the schedule-reminder CTA", () => {
    const { getByTestId, getByText } = renderWithTheme(
      <SessionSummaryScreen {...sessionProps} />,
    );
    expect(getByTestId("schedule-reminder-button")).toBeTruthy();
    expect(getByText("Schedule reminder")).toBeTruthy();
  });

  it("invokes onScheduleReminder when CTA pressed", () => {
    const onScheduleReminder = jest.fn();
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen
        {...sessionProps}
        onScheduleReminder={onScheduleReminder}
      />,
    );
    fireEvent.press(getByTestId("schedule-reminder-button"));
    expect(onScheduleReminder).toHaveBeenCalledTimes(1);
  });

  it("renders the bottom 'Back to home' CTA", () => {
    const { getByTestId, getByText } = renderWithTheme(
      <SessionSummaryScreen {...baseProps} />,
    );
    expect(getByTestId("back-to-home-button")).toBeTruthy();
    expect(getByText("Back to home")).toBeTruthy();
  });

  it("invokes onBackToHome when bottom CTA pressed", () => {
    const onBackToHome = jest.fn();
    const { getByTestId } = renderWithTheme(
      <SessionSummaryScreen {...baseProps} onBackToHome={onBackToHome} />,
    );
    fireEvent.press(getByTestId("back-to-home-button"));
    expect(onBackToHome).toHaveBeenCalledTimes(1);
  });

  it("supports overriding techniques via props", () => {
    const { getByTestId, queryByTestId } = renderWithTheme(
      <SessionSummaryScreen
        {...baseProps}
        techniques={[
          {
            id: "custom-1",
            iconName: "heart",
            hue: "peach",
            name: "Self compassion",
            caption: "ACT technique",
          },
        ]}
      />,
    );
    expect(getByTestId("technique-custom-1")).toBeTruthy();
    expect(queryByTestId("technique-thought-reframing")).toBeNull();
  });

  it("does not render legacy 'Freud' content", () => {
    const { queryByText } = renderWithTheme(
      <SessionSummaryScreen {...baseProps} />,
    );
    expect(queryByText(/freud/i)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Truthfulness contract (Phase 1 follow-up, 2026-07-28)
//
// This screen fabricated an entire clinical record. Every field defaulted:
// `firstName = "Rayyan"` (the developer's own name), `sessionDate = "April 9"`,
// `sessionMinutes = 14`, plus a DEFAULT_TOPIC reading "You shared about work
// stress and how anxiety shows up before meetings. We explored thought
// patterns and practiced a grounding exercise together.", DEFAULT_TECHNIQUES
// naming CBT techniques as though they had been used, and a DEFAULT_SMALL_ACTION
// prescribing "the 5-minute breathing exercise before your 3pm meeting".
//
// `SessionSummaryScreenContainer` in ChatStack passes none of them, so the
// screen would have presented an invented therapy session as the user's own.
//
// It happens to be unreachable today — nothing navigates to SessionSummary —
// which is the only reason no user has seen it. That makes this a landmine
// rather than a live defect, and the fix is the same either way: a screen that
// summarises a session it was told nothing about must say so.
// ---------------------------------------------------------------------------

describe("SessionSummaryScreen — truthfulness with no session", () => {
  const render_ = () => render(<SessionSummaryScreen {...baseProps} />);

  it("does not greet the user by the developer's name", () => {
    const { queryByText } = render_();
    expect(queryByText(/Rayyan/)).toBeNull();
  });

  it("does not invent a session date or duration", () => {
    const { queryByText } = render_();
    expect(queryByText(/April 9/)).toBeNull();
    expect(queryByText(/14 MIN/i)).toBeNull();
  });

  it("does not invent what was discussed", () => {
    const { queryByText, queryByTestId } = render_();
    expect(queryByText(/work stress and how anxiety shows up/i)).toBeNull();
    expect(queryByTestId("topic-hero")).toBeNull();
  });

  it("does not claim therapeutic techniques were used", () => {
    const { queryByTestId, queryByText } = render_();
    expect(queryByTestId("techniques-card")).toBeNull();
    expect(queryByText(/Thought reframing/i)).toBeNull();
  });

  it("does not prescribe an action for a session that did not happen", () => {
    const { queryByTestId, queryByText } = render_();
    expect(queryByTestId("small-action-card")).toBeNull();
    expect(queryByText(/before your 3pm meeting/i)).toBeNull();
  });

  it("renders an honest empty state instead", () => {
    const { getByTestId } = render_();
    expect(getByTestId("session-summary-empty")).toBeTruthy();
  });

  it("renders the real session when it is given one", () => {
    const { getByTestId, getByText } = render(
      <SessionSummaryScreen
        {...baseProps}
        firstName="Sam"
        sessionDate="July 28"
        sessionMinutes={9}
        topic={{ summary: "We talked about sleep.", tags: ["Sleep"] }}
      />,
    );
    expect(getByText(/Sam\./)).toBeTruthy();
    expect(getByTestId("topic-summary").props.children).toBe(
      "We talked about sleep.",
    );
  });
});
