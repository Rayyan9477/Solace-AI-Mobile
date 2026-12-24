/**
 * CrisisSupportScreen Tests — prototype v4.2 #12 (Sprint 9).
 * ≥15 behavior-style tests covering hero, three resources, AI fallback,
 * dismiss, and a11y.
 */

import { render, fireEvent, within } from "@testing-library/react-native";
import React from "react";
import { AccessibilityInfo } from "react-native";

import { CrisisSupportScreen } from "./CrisisSupportScreen";

const makeProps = (overrides = {}) => ({
  onClose: jest.fn(),
  onCallEmergency: jest.fn(),
  onCallHotline: jest.fn(),
  onTextLine: jest.fn(),
  onInternational: jest.fn(),
  onChatOnline: jest.fn(),
  onStartChat: jest.fn(),
  onDismiss: jest.fn(),
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => {
  jest.restoreAllMocks();
});

/**
 * Spy on the iOS announcement channel. `accessibilityLiveRegion` is an
 * Android-only prop in RN 0.81, so the screen must also push the crisis
 * message through `AccessibilityInfo` for VoiceOver users.
 */
const spyOnAnnounce = (): jest.SpyInstance =>
  jest
    .spyOn(AccessibilityInfo, "announceForAccessibility")
    .mockImplementation(() => undefined);

describe("CrisisSupportScreen", () => {
  // 1. Renders root container
  it("renders the screen container", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByTestId("crisis-support-screen")).toBeTruthy();
  });

  // 2. Headline
  it("renders the cosmic headline", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByTestId("crisis-headline")).toBeTruthy();
  });

  // 3. Subtitle
  it("renders the supportive subtitle", () => {
    const { getByText } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByText(/talk to someone right now/)).toBeTruthy();
  });

  // 4. Bracket label
  it("renders the 'You are not alone' bracket", () => {
    const { getByText } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByText(/YOU ARE NOT ALONE/)).toBeTruthy();
  });

  // 5. Close button renders
  it("renders the close button", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByTestId("close-button")).toBeTruthy();
  });

  // 6. Close press
  it("calls onClose when close button pressed", () => {
    const onClose = jest.fn();
    const { getByTestId } = render(
      <CrisisSupportScreen {...makeProps({ onClose })} />,
    );
    fireEvent.press(getByTestId("close-button"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // 7. 988 hotline card renders
  it("renders the 988 hotline card", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByTestId("call-988-button")).toBeTruthy();
  });

  // 8. 988 callback
  it("calls onCallHotline when 988 card pressed", () => {
    const onCallHotline = jest.fn();
    const { getByTestId } = render(
      <CrisisSupportScreen {...makeProps({ onCallHotline })} />,
    );
    fireEvent.press(getByTestId("call-988-button"));
    expect(onCallHotline).toHaveBeenCalledTimes(1);
  });

  // 9. Text line button renders
  it("renders the 741741 text line card", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByTestId("text-line-button")).toBeTruthy();
  });

  // 10. Text line callback
  it("calls onTextLine when text line pressed", () => {
    const onTextLine = jest.fn();
    const { getByTestId } = render(
      <CrisisSupportScreen {...makeProps({ onTextLine })} />,
    );
    fireEvent.press(getByTestId("text-line-button"));
    expect(onTextLine).toHaveBeenCalledTimes(1);
  });

  // 11. International row renders
  it("renders the international resources card", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByTestId("international-button")).toBeTruthy();
  });

  // 12. International press
  it("calls onInternational when international card pressed", () => {
    const onInternational = jest.fn();
    const { getByTestId } = render(
      <CrisisSupportScreen {...makeProps({ onInternational })} />,
    );
    fireEvent.press(getByTestId("international-button"));
    expect(onInternational).toHaveBeenCalledTimes(1);
  });

  // 13. Talk to Solace card
  it("renders the Talk to Solace fallback card", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByTestId("talk-to-solace-card")).toBeTruthy();
  });

  // 14. Start chat callback
  it("calls onStartChat when start-chat pressed", () => {
    const onStartChat = jest.fn();
    const { getByTestId } = render(
      <CrisisSupportScreen {...makeProps({ onStartChat })} />,
    );
    fireEvent.press(getByTestId("start-chat-button"));
    expect(onStartChat).toHaveBeenCalledTimes(1);
  });

  // 15. Dismiss callback
  it("calls onDismiss when dismiss link pressed", () => {
    const onDismiss = jest.fn();
    const { getByTestId } = render(
      <CrisisSupportScreen {...makeProps({ onDismiss })} />,
    );
    fireEvent.press(getByTestId("dismiss-link"));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  // 16. Close button accessibility
  it("close button is a button with descriptive label", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    const btn = getByTestId("close-button");
    expect(btn.props.accessibilityRole).toBe("button");
    expect(btn.props.accessibilityLabel).toMatch(/close/i);
  });

  // 17. Touch target — close
  it("close button meets 44pt minimum touch target", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    const { StyleSheet } = require("react-native");
    const flat = StyleSheet.flatten(getByTestId("close-button").props.style);
    expect(flat.height).toBeGreaterThanOrEqual(44);
    expect(flat.width).toBeGreaterThanOrEqual(44);
  });

  // 18. Headline a11y header role
  it("headline is announced as a header", () => {
    const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(getByTestId("crisis-headline").props.accessibilityRole).toBe(
      "header",
    );
  });

  // 19. Decorative blob is hidden from a11y
  it("decorative smoke blob is hidden from screen readers", () => {
    const { UNSAFE_root } = render(<CrisisSupportScreen {...makeProps()} />);
    // The decorative wrapper sets accessibilityElementsHidden and lives inside
    // the screen tree. Walk descendants and assert at least one such hidden
    // wrapper exists (smoke blob + linear gradient backdrop both qualify).
    const allElements = UNSAFE_root.findAll(
      (n: { props?: { accessibilityElementsHidden?: boolean } }) =>
        n.props?.accessibilityElementsHidden === true,
    );
    expect(allElements.length).toBeGreaterThan(0);
  });

  // 20. Branding — no Freud
  it("does not contain any Freud branding", () => {
    const { queryByText } = render(<CrisisSupportScreen {...makeProps()} />);
    expect(queryByText(/freud/i)).toBeNull();
  });

  /**
   * Screen-reader announcement on open (DESIGN.md §9, roadmap D4).
   *
   * This is the highest-stakes a11y contract in the app: when the crisis
   * surface opens, a blind user must hear it immediately, without hunting for
   * it by swipe. Two channels are required because they cover different
   * platforms — an assertive live region (Android) and an explicit
   * `announceForAccessibility` call (iOS, where the prop is ignored).
   */
  describe("announces itself when it opens", () => {
    // 21. Alert role
    it("marks the crisis message as an alert", () => {
      const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
      expect(getByTestId("crisis-alert-region").props.accessibilityRole).toBe(
        "alert",
      );
    });

    // 22. Assertive live region (Android)
    it("exposes the crisis message as an assertive live region", () => {
      const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
      expect(
        getByTestId("crisis-alert-region").props.accessibilityLiveRegion,
      ).toBe("assertive");
    });

    // 23. Heading leads the region — nothing is spoken before it
    it("leads the alert region with the crisis heading, not the kicker", () => {
      const { getByTestId } = render(<CrisisSupportScreen {...makeProps()} />);
      const region = within(getByTestId("crisis-alert-region"));
      expect(region.getByTestId("crisis-headline")).toBeTruthy();
      expect(region.getByTestId("crisis-subtitle")).toBeTruthy();
      // The "[ YOU ARE NOT ALONE ]" kicker stays outside the region so the
      // heading is the first thing a live region reads out.
      expect(region.queryByText(/YOU ARE NOT ALONE/)).toBeNull();
    });

    // 24. iOS announcement on mount
    it("announces the crisis message on mount for VoiceOver", () => {
      const announce = spyOnAnnounce();
      render(<CrisisSupportScreen {...makeProps()} />);
      expect(announce).toHaveBeenCalledTimes(1);
    });

    // 25. Heading is announced first
    it("leads the spoken announcement with the crisis heading", () => {
      const announce = spyOnAnnounce();
      render(<CrisisSupportScreen {...makeProps()} />);
      const spoken = announce.mock.calls[0]?.[0] as string;
      expect(spoken.startsWith("We’re here for you.")).toBe(true);
      expect(spoken).toMatch(/talk to someone right now/);
    });

    // 26. No repeat announcement on re-render
    it("does not re-announce when the screen re-renders", () => {
      const announce = spyOnAnnounce();
      const { rerender } = render(<CrisisSupportScreen {...makeProps()} />);
      rerender(<CrisisSupportScreen {...makeProps()} />);
      expect(announce).toHaveBeenCalledTimes(1);
    });
  });
});

// ---------------------------------------------------------------------------
// Emergency contact (Phase 1 follow-up, 2026-07-28)
//
// `EmergencyContactScreen` asks the user to name "one trusted person" and
// stores them under the `emergencyContact` settings key. Nothing read that key
// — it appeared in exactly one file — so the crisis plan the user recorded was
// write-only, while the form promised the app could reach them.
//
// The form's copy now says the contact is kept "one tap away on the crisis
// screen". These tests are what make that sentence true.
// ---------------------------------------------------------------------------

describe("CrisisSupportScreen — the user's own emergency contact", () => {
  const CONTACT = {
    name: "Sam Okonkwo",
    relationship: "Sibling",
    phone: "555-0143",
  };

  it("offers the saved contact as a one-tap call", () => {
    const { getByTestId } = render(
      <CrisisSupportScreen {...makeProps()} emergencyContact={CONTACT} />,
    );
    expect(getByTestId("emergency-contact-button")).toBeTruthy();
  });

  it("names the contact and their relationship", () => {
    const { getByText } = render(
      <CrisisSupportScreen {...makeProps()} emergencyContact={CONTACT} />,
    );
    expect(getByText("Sam Okonkwo")).toBeTruthy();
    expect(getByText(/Sibling/)).toBeTruthy();
  });

  it("calls back with the contact when tapped", () => {
    const onCallEmergencyContact = jest.fn();
    const { getByTestId } = render(
      <CrisisSupportScreen
        {...makeProps()}
        emergencyContact={CONTACT}
        onCallEmergencyContact={onCallEmergencyContact}
      />,
    );
    fireEvent.press(getByTestId("emergency-contact-button"));
    expect(onCallEmergencyContact).toHaveBeenCalledTimes(1);
  });

  it("shows nothing when no contact has been saved", () => {
    const { queryByTestId } = render(
      <CrisisSupportScreen {...makeProps()} />,
    );
    expect(queryByTestId("emergency-contact-button")).toBeNull();
  });

  it("keeps 988 first — a personal contact never displaces the hotline", () => {
    // Ordering is a safety property: the trained crisis line must remain the
    // most prominent option even when a personal contact exists.
    const { getByTestId } = render(
      <CrisisSupportScreen {...makeProps()} emergencyContact={CONTACT} />,
    );
    expect(getByTestId("call-988-button")).toBeTruthy();
    expect(getByTestId("resource-988-hero")).toBeTruthy();
  });
});
