/**
 * ProfileDashboardScreen Tests — prototype v4.2 #09 reskin (Sprint 8).
 * ≥15 behavior-style tests for header, stats, settings, sign-out.
 */

import { render, fireEvent } from "@testing-library/react-native";
import React from "react";

import { ProfileDashboardScreen } from "./ProfileDashboardScreen";

const makeProps = (overrides = {}) => ({
  onChangePhoto: jest.fn(),
  onPersonalInfo: jest.fn(),
  onNotifications: jest.fn(),
  onPrivacy: jest.fn(),
  onLanguage: jest.fn(),
  onWriteToUs: jest.fn(),
  onInvite: jest.fn(),
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Truthfulness contract (Phase 1, 2026-07-28)
//
// This screen defaulted to `userName = "Rayyan Ahmed"`, `isPremium = true`,
// `streakDays = 23`, `sessionCount = 142` and `unreadNotifications = 3`. The
// stack supplies the three aggregates from the repositories, so those were
// dead defaults — but the identity fields were not: nothing in the app has
// ever captured a user's name, and there is no subscription system at all, so
// every install greeted its owner by someone else's name and told them they
// were a paying premium member.
//
// That `23` is also where the Notifications inbox got its "Streak milestone:
// 23 days" claim, which contradicted the 0-day streak Home actually rendered.
//
// Rule: a screen must never invent user data.
// ---------------------------------------------------------------------------

describe("ProfileDashboardScreen — truthfulness with no account data", () => {
  it("does not greet the user by an invented name", () => {
    const { queryByText } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(queryByText("Rayyan Ahmed")).toBeNull();
  });

  it("shows a neutral header instead of a name it does not have", () => {
    const { getByTestId } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(getByTestId("profile-name").props.children).toBe("Your profile");
  });

  it("shows a placeholder avatar rather than someone else's initial", () => {
    const { getByTestId, queryByTestId } = render(
      <ProfileDashboardScreen {...makeProps()} />,
    );
    expect(getByTestId("avatar-placeholder")).toBeTruthy();
    expect(queryByTestId("avatar-initial")).toBeNull();
  });

  it("does not claim a premium subscription that does not exist", () => {
    const { queryByTestId } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(queryByTestId("premium-chip")).toBeNull();
  });

  it("does not claim unread notifications", () => {
    const { queryByText } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(queryByText("3")).toBeNull();
  });

  it("still renders a supplied name and initial", () => {
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps()} userName="Sam Okonkwo" />,
    );
    expect(getByTestId("profile-name").props.children).toBe("Sam Okonkwo");
    expect(getByTestId("avatar-initial").props.children).toBe("S");
  });
});

describe("ProfileDashboardScreen", () => {
  // 1. Render
  it("renders the screen container", () => {
    const { getByTestId } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(getByTestId("profile-dashboard-screen")).toBeTruthy();
  });

  // 2. Neutral header when no name is known
  it("renders a neutral header when no user name is supplied", () => {
    const { getByText } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(getByText("Your profile")).toBeTruthy();
  });

  // 3. Custom user name
  it("renders provided user name", () => {
    const { getByText } = render(
      <ProfileDashboardScreen {...makeProps()} userName="Alex Smith" />,
    );
    expect(getByText("Alex Smith")).toBeTruthy();
  });

  // 4. Avatar initial defaults from name
  it("uses first character of name as avatar initial", () => {
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps()} userName="Maya Lin" />,
    );
    expect(getByTestId("avatar-initial").props.children).toBe("M");
  });

  // 5. Custom initial
  it("respects userInitial override", () => {
    const { getByTestId } = render(
      <ProfileDashboardScreen
        {...makeProps()}
        userName="Rayyan"
        userInitial="X"
      />,
    );
    expect(getByTestId("avatar-initial").props.children).toBe("X");
  });

  // 6. Premium chip renders when the account really is premium
  it("renders premium chip when isPremium is true", () => {
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps()} isPremium />,
    );
    expect(getByTestId("premium-chip")).toBeTruthy();
  });

  // 7. Premium chip hides when not premium
  it("does not render premium chip when isPremium is false", () => {
    const { queryByTestId } = render(
      <ProfileDashboardScreen {...makeProps()} isPremium={false} />,
    );
    expect(queryByTestId("premium-chip")).toBeNull();
  });

  // 8. Camera badge fires onChangePhoto
  it("calls onChangePhoto when camera badge pressed", () => {
    const onChangePhoto = jest.fn();
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps({ onChangePhoto })} />,
    );
    fireEvent.press(getByTestId("change-photo-button"));
    expect(onChangePhoto).toHaveBeenCalledTimes(1);
  });

  // 9. Stats grid — three tiles
  it("renders three stat tiles", () => {
    const { getByTestId } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(getByTestId("stat-streak")).toBeTruthy();
    expect(getByTestId("stat-sessions")).toBeTruthy();
    expect(getByTestId("stat-mindful")).toBeTruthy();
  });

  // 10. Streak value shows
  it("displays the supplied streak value", () => {
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps()} streakDays={23} />,
    );
    expect(getByTestId("stat-streak").props.accessibilityLabel).toBe(
      "Streak: 23d",
    );
  });

  // 11. Sessions value shows
  it("displays the supplied sessions value", () => {
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps()} sessionCount={142} />,
    );
    expect(getByTestId("stat-sessions").props.accessibilityLabel).toBe(
      "Journal: 142",
    );
  });

  // 12. Mindful value shows
  it("displays the supplied mindful hours value", () => {
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps()} mindfulHours={12} />,
    );
    expect(getByTestId("stat-mindful").props.accessibilityLabel).toBe(
      "Mindful: 12h",
    );
  });

  it("shows a few minutes of practice as minutes, not as 0.0 hours", () => {
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps()} mindfulHours={3 / 60} />,
    );
    expect(getByTestId("stat-mindful").props.accessibilityLabel).toBe("Mindful: 3min");
  });

  // 13. Settings rows — account
  it("renders all account section rows", () => {
    const { getByTestId } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(getByTestId("row-personal-info")).toBeTruthy();
    expect(getByTestId("row-notifications")).toBeTruthy();
    expect(getByTestId("row-privacy")).toBeTruthy();
    expect(getByTestId("row-language")).toBeTruthy();
  });

  // 14. Settings rows — support
  it("renders all support section rows", () => {
    const { getByTestId } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(getByTestId("row-write-to-us")).toBeTruthy();
    expect(getByTestId("row-invite")).toBeTruthy();
  });

  // 15. Personal info row press
  it("calls onPersonalInfo when row pressed", () => {
    const onPersonalInfo = jest.fn();
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps({ onPersonalInfo })} />,
    );
    fireEvent.press(getByTestId("row-personal-info"));
    expect(onPersonalInfo).toHaveBeenCalledTimes(1);
  });

  // 16. Notifications row press
  it("calls onNotifications when row pressed", () => {
    const onNotifications = jest.fn();
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps({ onNotifications })} />,
    );
    fireEvent.press(getByTestId("row-notifications"));
    expect(onNotifications).toHaveBeenCalledTimes(1);
  });

  // 17. Sign out — explicit prop wins
  it("calls onSignOut prop when provided", () => {
    const onSignOut = jest.fn();
    const { getByTestId } = render(
      <ProfileDashboardScreen {...makeProps({ onSignOut })} />,
    );
    fireEvent.press(getByTestId("sign-out-button"));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  // 18. Footer
  it("renders the version footer", () => {
    const { getByText } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(getByText(/Solace \d+\.\d+\.\d+/)).toBeTruthy();
  });

  // 19. a11y — name is announced as header
  it("name is announced as a header", () => {
    const { getByTestId } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(getByTestId("profile-name").props.accessibilityRole).toBe("header");
  });

  // 20. a11y — camera badge meets touch target
  it("camera badge button meets 44pt minimum touch target", () => {
    const { getByTestId } = render(<ProfileDashboardScreen {...makeProps()} />);
    const btn = getByTestId("change-photo-button");
    const { StyleSheet } = require("react-native");
    const flat = StyleSheet.flatten(btn.props.style);
    expect(flat.minHeight).toBeGreaterThanOrEqual(44);
    expect(flat.minWidth).toBeGreaterThanOrEqual(44);
  });

  // 21. Branding — no Freud
  it("does not contain any Freud branding", () => {
    const { queryByText } = render(<ProfileDashboardScreen {...makeProps()} />);
    expect(queryByText(/freud/i)).toBeNull();
  });
});
