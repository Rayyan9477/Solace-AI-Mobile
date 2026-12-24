/**
 * OnboardingProgressBar Component
 * @description Segmented horizontal progress indicator for onboarding carousel
 */

import React from "react";
import { View, StyleSheet } from "react-native";
import type { OnboardingProgressBarProps } from "./OnboardingCarouselCard.types";
import { palette } from "../../../theme";
import { a11yValue } from "@/shared/utils/a11y";

/**
 * OnboardingProgressBar Component
 * Displays a segmented progress bar showing current step in onboarding
 *
 * @example
 * ```tsx
 * // Step 1 of 5
 * <OnboardingProgressBar currentStep={1} totalSteps={5} />
 *
 * // Step 3 of 5 with custom colors
 * <OnboardingProgressBar
 *   currentStep={3}
 *   totalSteps={5}
 *   activeColor="#C4A574"
 *   inactiveColor="#4A4A4A"
 * />
 * ```
 */
export function OnboardingProgressBar({
  currentStep,
  totalSteps,
  activeColor = palette.sage[300],
  inactiveColor = palette.midnight[700],
  testID,
  style,
}: OnboardingProgressBarProps): React.ReactElement {
  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${currentStep} of ${totalSteps}`}
      {...a11yValue({
        min: 1,
        max: totalSteps,
        now: currentStep,
      })}
      style={[styles.container, style]}
    >
      {Array.from({ length: totalSteps }, (_, index) => {
        const stepNumber = index + 1;
        const isActive = stepNumber <= currentStep;

        return (
          <View
            key={`segment-${stepNumber}`}
            testID={testID ? `${testID}-segment-${stepNumber}` : undefined}
            style={[
              styles.segment,
              {
                backgroundColor: isActive ? activeColor : inactiveColor,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 24,
    width: "100%",
  },
  segment: {
    borderRadius: 2,
    flex: 1,
    height: 4,
  },
});

export default OnboardingProgressBar;
