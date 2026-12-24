/**
 * MoodSelectorScreen Tests
 * @description Prototype v4.2 #21 Daily Check-in reskin (Sprint 6)
 *
 * Covers: render, snapshot, headline, MoodFace hero, radio strip,
 * influence chips, note input, CTA button, a11y, reduced-motion,
 * and backward-compat with the legacy prop API.
 */

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { MoodSelectorScreen } from "./MoodSelectorScreen";

// ---------------------------------------------------------------------------
// Shared fixture
// ---------------------------------------------------------------------------

const defaultProps = {
  selectedMoodIndex: 3,
  onBack: jest.fn(),
  onMoodChange: jest.fn(),
  onSetMood: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe("MoodSelectorScreen", () => {
  // 1. Render
  it("renders the screen container", () => {
    const { getByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    expect(getByTestId("mood-selector-screen")).toBeTruthy();
  });

  // 2. Snapshot
  it("matches snapshot (default theme)", () => {
    const tree = render(<MoodSelectorScreen {...defaultProps} />).toJSON();
    expect(tree).toMatchSnapshot();
  });

  // 3. Headline text present
  it("displays 'How are you' headline text", () => {
    const { getByText } = render(<MoodSelectorScreen {...defaultProps} />);
    expect(getByText(/How are you/i)).toBeTruthy();
  });

  it("shows every face with its word", () => {
    const { getByText } = render(<MoodSelectorScreen {...defaultProps} />);
    for (const word of ["Struggling", "Down", "Neutral", "Content", "Overjoyed"]) {
      expect(getByText(word)).toBeTruthy();
    }
  });

  // 5. 5 mood radio circles render
  it("renders 5 mood radio circles", () => {
    const { getAllByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    const radios = getAllByTestId(/^mood-radio-/);
    expect(radios).toHaveLength(5);
  });

  // 6. Tapping a radio circle calls onMoodChange with new index
  it("calls onMoodChange with correct index when a radio circle is pressed", () => {
    const onMoodChange = jest.fn();
    const { getByTestId } = render(
      <MoodSelectorScreen {...defaultProps} onMoodChange={onMoodChange} />,
    );
    // mood-radio-2 → level 2 → index 1 (level - 1)
    fireEvent.press(getByTestId("mood-radio-2"));
    expect(onMoodChange).toHaveBeenCalledWith(1);
  });

  // 7. All 8 influence chips render
  it("renders all 8 influence chips", () => {
    const { getAllByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    const chips = getAllByTestId(/^influence-chip-/);
    expect(chips).toHaveLength(8);
  });

  // 8. Tapping a chip toggles selection (calls onInfluencesChange)
  it("calls onInfluencesChange when an influence chip is tapped", () => {
    const onInfluencesChange = jest.fn();
    const { getByTestId } = render(
      <MoodSelectorScreen
        {...defaultProps}
        selectedInfluences={[]}
        onInfluencesChange={onInfluencesChange}
      />,
    );
    fireEvent.press(getByTestId("influence-chip-sleep"));
    expect(onInfluencesChange).toHaveBeenCalledWith(["sleep"]);
  });

  it("removes an already-selected influence when tapped again", () => {
    const onInfluencesChange = jest.fn();
    const { getByTestId } = render(
      <MoodSelectorScreen
        {...defaultProps}
        selectedInfluences={["sleep", "work"]}
        onInfluencesChange={onInfluencesChange}
      />,
    );
    fireEvent.press(getByTestId("influence-chip-sleep"));
    expect(onInfluencesChange).toHaveBeenCalledWith(["work"]);
  });

  // 9. Note input renders and accepts text
  it("renders the note input", () => {
    const { getByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    expect(getByTestId("mood-note-input")).toBeTruthy();
  });

  it("calls onNoteChange when note text changes", () => {
    const onNoteChange = jest.fn();
    const { getByTestId } = render(
      <MoodSelectorScreen
        {...defaultProps}
        note=""
        onNoteChange={onNoteChange}
      />,
    );
    fireEvent.changeText(getByTestId("mood-note-input-input"), "Feeling tired");
    expect(onNoteChange).toHaveBeenCalledWith("Feeling tired");
  });

  // 10. CTA has testID="log-mood-button"
  it("CTA button has testID 'log-mood-button'", () => {
    const { getByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    expect(getByTestId("log-mood-button")).toBeTruthy();
  });

  // 11. CTA press calls onSetMood
  it("CTA press calls onSetMood", () => {
    const onSetMood = jest.fn();
    const { getByTestId } = render(
      <MoodSelectorScreen {...defaultProps} onSetMood={onSetMood} />,
    );
    fireEvent.press(getByTestId("log-mood-button"));
    expect(onSetMood).toHaveBeenCalledTimes(1);
  });

  // 12. Back/close button calls onBack/onClose
  it("close button calls onBack when onClose is not provided", () => {
    const onBack = jest.fn();
    const { getByTestId } = render(
      <MoodSelectorScreen {...defaultProps} onBack={onBack} />,
    );
    fireEvent.press(getByTestId("close-button"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("close button calls onClose when provided, not onBack", () => {
    const onBack = jest.fn();
    const onClose = jest.fn();
    const { getByTestId } = render(
      <MoodSelectorScreen {...defaultProps} onBack={onBack} onClose={onClose} />,
    );
    fireEvent.press(getByTestId("close-button"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onBack).not.toHaveBeenCalled();
  });

  // 13. CTA has accessibilityLabel + role
  it("CTA button has accessibilityLabel", () => {
    const { getByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    const btn = getByTestId("log-mood-button");
    expect(btn.props.accessibilityLabel).toBe("Save");
  });

  it("CTA button has accessibilityRole 'button'", () => {
    const { getByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    const btn = getByTestId("log-mood-button");
    expect(btn.props.accessibilityRole).toBe("button");
  });

  // Radio strip a11y
  it("radio strip is annotated as a radiogroup", () => {
    const { getByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    const strip = getByTestId("mood-intensity-radiogroup");
    expect(strip.props.accessibilityRole).toBe("radiogroup");
  });

  it("selected radio has accessibilityState checked=true", () => {
    // selectedMoodIndex=3 → level 4 → mood-radio-4
    const { getByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    const selected = getByTestId("mood-radio-4");
    expect(selected.props.accessibilityState).toEqual({ checked: true });
  });

  it("non-selected radios have accessibilityState checked=false", () => {
    const { getByTestId } = render(<MoodSelectorScreen {...defaultProps} />);
    const unselected = getByTestId("mood-radio-1");
    expect(unselected.props.accessibilityState).toEqual({ checked: false });
  });
});
