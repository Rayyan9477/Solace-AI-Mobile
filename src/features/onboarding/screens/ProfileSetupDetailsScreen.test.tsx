/**
 * ProfileSetupDetailsScreen Tests
 * @description Tests for profile details form during profile setup
 * @task Task 3.3.2: Profile Setup Details Screen (Screen 16)
 */

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { Alert } from "react-native";
import { ProfileSetupDetailsScreen } from "./ProfileSetupDetailsScreen";
import { palette } from "@/shared/theme";

describe("ProfileSetupDetailsScreen", () => {
  const mockOnBack = jest.fn();
  const mockOnContinue = jest.fn();
  const mockOnEditPhoto = jest.fn();
  const mockOnGenderPress = jest.fn();
  const mockOnLocationPress = jest.fn();

  const defaultProps = {
    onBack: mockOnBack,
    onContinue: mockOnContinue,
    onEditPhoto: mockOnEditPhoto,
    onGenderPress: mockOnGenderPress,
    onLocationPress: mockOnLocationPress,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the screen", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("profile-setup-details-screen")).toBeTruthy();
  });

  it("displays the curved header", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("curved-header")).toBeTruthy();
  });

  it("displays the back button", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("back-button")).toBeTruthy();
  });

  it("calls onBack when back button is pressed", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    fireEvent.press(getByTestId("back-button"));
    expect(mockOnBack).toHaveBeenCalledTimes(1);
  });

  it("displays Profile Setup title", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText("Profile Setup")).toBeTruthy();
  });

  it("displays the profile photo", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("profile-photo")).toBeTruthy();
  });

  it("displays the edit photo button", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("edit-photo-button")).toBeTruthy();
  });

  it("calls onEditPhoto when edit button is pressed", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    fireEvent.press(getByTestId("edit-photo-button"));
    expect(mockOnEditPhoto).toHaveBeenCalledTimes(1);
  });

  it("displays the Full Name input field", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("full-name-input")).toBeTruthy();
  });

  it("displays the Full Name label", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText("Full Name")).toBeTruthy();
  });

  it("displays the Email Address input field", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("email-input")).toBeTruthy();
  });

  it("displays the Email Address label", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText("Email Address")).toBeTruthy();
  });

  it("displays the Password input field", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("password-input")).toBeTruthy();
  });

  it("displays the Password label", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText("Password")).toBeTruthy();
  });

  it("displays the password visibility toggle", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("password-toggle")).toBeTruthy();
  });

  it("displays the Account Type selector", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("account-type-selector")).toBeTruthy();
  });

  it("displays the Account Type label", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText("Account Type")).toBeTruthy();
  });

  it("displays the account type options", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText("Psychiatrist")).toBeTruthy();
    expect(getByText("Patient")).toBeTruthy();
    expect(getByText("Professional")).toBeTruthy();
  });

  it("displays the Weight slider", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("weight-slider")).toBeTruthy();
  });

  it("displays the Weight label", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText("Weight")).toBeTruthy();
  });

  it("displays the Gender dropdown", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("gender-dropdown")).toBeTruthy();
  });

  it("displays the Gender label", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText("Gender")).toBeTruthy();
  });

  it("calls onGenderPress when gender dropdown is pressed", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    fireEvent.press(getByTestId("gender-dropdown"));
    expect(mockOnGenderPress).toHaveBeenCalledTimes(1);
  });

  it("displays the Location dropdown", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("location-dropdown")).toBeTruthy();
  });

  it("displays the Location label", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText("Location")).toBeTruthy();
  });

  it("calls onLocationPress when location dropdown is pressed", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    fireEvent.press(getByTestId("location-dropdown"));
    expect(mockOnLocationPress).toHaveBeenCalledTimes(1);
  });

  it("displays the Continue button", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByTestId("continue-button")).toBeTruthy();
  });

  it("displays the Continue button text", () => {
    const { getByText } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    expect(getByText(/Continue/)).toBeTruthy();
  });

  it("calls onContinue when Continue button is pressed after entering name", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    fireEvent.changeText(getByTestId("full-name-input"), "John Doe");
    fireEvent.press(getByTestId("continue-button"));
    expect(mockOnContinue).toHaveBeenCalledTimes(1);
  });

  it("does not call onContinue when full name is empty", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    fireEvent.press(getByTestId("continue-button"));
    expect(mockOnContinue).not.toHaveBeenCalled();
  });

  it("has dark background color", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    const container = getByTestId("profile-setup-details-screen");
    const styles = Array.isArray(container.props.style)
      ? container.props.style
      : [container.props.style];
    const hasBackgroundColor = styles.some(
      (s: Record<string, unknown> | null | undefined) =>
        s?.backgroundColor === palette.midnight[950]
    );
    expect(hasBackgroundColor).toBe(true);
  });

  it("back button has proper accessibility", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    const button = getByTestId("back-button");
    expect(button.props.accessibilityRole).toBe("button");
    expect(button.props.accessibilityLabel).toBe("Go back");
  });

  it("Continue button has proper accessibility", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    const button = getByTestId("continue-button");
    expect(button.props.accessibilityRole).toBe("button");
  });

  it("Continue button has minimum touch target size", () => {
    const { getByTestId } = render(
      <ProfileSetupDetailsScreen {...defaultProps} />
    );
    const button = getByTestId("continue-button");
    const styles = Array.isArray(button.props.style)
      ? button.props.style.flat()
      : [button.props.style];
    const buttonStyles = styles.reduce(
      (acc: Record<string, unknown>, s: Record<string, unknown>) => ({ ...acc, ...s }),
      {} as Record<string, unknown>,
    );
    expect(buttonStyles.minHeight).toBeGreaterThanOrEqual(44);
  });

  // Full Name validation (Phase 1 item 1.5) ───────────────────────────────────
  //
  // Continue used to be gated behind Alert.alert, which is a no-op on
  // react-native-web (so the button read as silently dead) and a modal
  // interrupt on native where an inline message belongs.
  describe("Full Name validation", () => {
    const FULL_NAME_ERROR = "Enter your full name";

    it("never uses Alert.alert to report a validation problem", () => {
      const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
      const { getByTestId } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      fireEvent.press(getByTestId("continue-button"));
      fireEvent.changeText(getByTestId("full-name-input"), "  ");
      fireEvent.press(getByTestId("continue-button"));
      expect(alertSpy).not.toHaveBeenCalled();
      alertSpy.mockRestore();
    });

    it("disables Continue while the full name is blank and enables it once entered", () => {
      const { getByTestId } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      const button = getByTestId("continue-button");
      expect(button.props.accessibilityState?.disabled).toBe(true);
      fireEvent.changeText(getByTestId("full-name-input"), "Jamie Rivers");
      expect(
        getByTestId("continue-button").props.accessibilityState?.disabled
      ).toBe(false);
    });

    it("treats a whitespace-only full name as blank", () => {
      const { getByTestId } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      fireEvent.changeText(getByTestId("full-name-input"), "     ");
      expect(
        getByTestId("continue-button").props.accessibilityState?.disabled
      ).toBe(true);
      fireEvent.press(getByTestId("continue-button"));
      expect(mockOnContinue).not.toHaveBeenCalled();
    });

    it("stays quiet until the field is touched, then reports it inline", () => {
      const { getByTestId, queryByTestId, getByText } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      expect(queryByTestId("full-name-error")).toBeNull();
      fireEvent.changeText(getByTestId("full-name-input"), "Jamie");
      fireEvent.changeText(getByTestId("full-name-input"), "");
      expect(queryByTestId("full-name-error")).not.toBeNull();
      expect(getByText(FULL_NAME_ERROR)).toBeTruthy();
    });

    it("clears the inline error once a name is entered", () => {
      const { getByTestId, queryByTestId } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      fireEvent.changeText(getByTestId("full-name-input"), "Jamie");
      fireEvent.changeText(getByTestId("full-name-input"), "");
      expect(queryByTestId("full-name-error")).not.toBeNull();
      fireEvent.changeText(getByTestId("full-name-input"), "Jamie Rivers");
      expect(queryByTestId("full-name-error")).toBeNull();
    });

    it("announces the inline error as an alert with a polite live region", () => {
      const { getByTestId } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      fireEvent.changeText(getByTestId("full-name-input"), "Jamie");
      fireEvent.changeText(getByTestId("full-name-input"), "");
      const error = getByTestId("full-name-error");
      expect(error.props.accessibilityRole).toBe("alert");
      expect(error.props.accessibilityLiveRegion).toBe("polite");
    });

    it("associates the error with the Full Name input via its label", () => {
      const { getByTestId } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      const input = getByTestId("full-name-input");
      expect(input.props.accessibilityLabel).toBe("Full name input");
      fireEvent.changeText(input, "Jamie");
      fireEvent.changeText(input, "");
      expect(getByTestId("full-name-input").props.accessibilityLabel).toBe(
        `Full name input, ${FULL_NAME_ERROR}`
      );
    });

    it("explains via accessibilityHint why Continue is disabled, and drops the hint once it is not", () => {
      const { getByTestId } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      expect(getByTestId("continue-button").props.accessibilityHint).toBe(
        "Enter your full name to continue"
      );
      fireEvent.changeText(getByTestId("full-name-input"), "Jamie Rivers");
      expect(
        getByTestId("continue-button").props.accessibilityHint
      ).toBeUndefined();
    });
  });

  // Radio semantics — VoiceOver/TalkBack read `checked` on a radio; `selected`
  // is for tabs and list rows and announces nothing about the chosen account
  // type. The pills carry no testID, so they are queried by role.
  describe("radio semantics", () => {
    it("announces the chosen account type via accessibilityState.checked", () => {
      const { getAllByRole } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      // accountTypes order is psychiatrist, patient, professional; "patient" is
      // the default state.
      const pills = getAllByRole("radio");
      expect(pills[1].props.accessibilityState?.checked).toBe(true);
    });

    it("announces unchosen account types via accessibilityState.checked=false", () => {
      const { getAllByRole } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      const pills = getAllByRole("radio");
      expect(pills[0].props.accessibilityState?.checked).toBe(false);
      expect(pills[2].props.accessibilityState?.checked).toBe(false);
    });

    it("moves checked to the pill that was tapped", () => {
      const { getAllByRole } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      fireEvent.press(getAllByRole("radio")[2]);
      const pills = getAllByRole("radio");
      expect(pills[2].props.accessibilityState?.checked).toBe(true);
      expect(pills[1].props.accessibilityState?.checked).toBe(false);
    });

    it("does not use the tab-only `selected` state on a radio", () => {
      const { getAllByRole } = render(
        <ProfileSetupDetailsScreen {...defaultProps} />
      );
      expect(
        getAllByRole("radio")[1].props.accessibilityState?.selected
      ).toBeUndefined();
    });
  });
});
