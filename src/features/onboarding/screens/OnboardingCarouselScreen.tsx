/** Four short pages on what Solace does, one at a time. */

import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { ScreenContainer } from "@/shared/components/atoms/layout";
import { FlowFooter, MainButton, StepProgress } from "@/shared/components/molecules/steps/Steps";
import {
  BreathingOrb,
  ConcentricRings,
  IconTile,
} from "@/shared/components/primitives";
import { useIsShortWindow } from "@/shared/layout/layout";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { useTheme } from "@/shared/theme/useTheme";

// ─── Public API ──────────────────────────────────────────────────────────────

export interface OnboardingCarouselScreenProps {
  /** Called when user taps "Get started" on the last step */
  onComplete: () => void;
  /** Called when user taps "Skip" */
  onSkip?: () => void;
  /** Initial step index 0-3 (uncontrolled — internal state owns pager) */
  initialStep?: number;
  testID?: string;
}

// ─── Step definitions ────────────────────────────────────────────────────────

interface StepDefinition {
  titleStart: string;
  titleItalic: string;
  titleEnd?: string;
  body: string;
  iconName: string;
}

const STEPS: StepDefinition[] = [
  {
    titleStart: "Meet Solace, your AI ",
    titleItalic: "companion",
    titleEnd: ".",
    body: "Somewhere to think out loud, with ideas from CBT and mindfulness.",
    iconName: "sparkles",
  },
  {
    titleStart: "Quick check-ins, ",
    titleItalic: "your own patterns",
    titleEnd: ".",
    body: "Log your mood in 30 seconds. After a week or two, patterns start to show.",
    iconName: "heart",
  },
  {
    titleStart: "Your private journal, ",
    titleItalic: "kept here",
    titleEnd: ".",
    body: "A sentence or a page. Your entries stay on this device.",
    iconName: "book-open",
  },
  {
    titleStart: "Breathing, sleep, ",
    titleItalic: "mindful audio",
    titleEnd: ".",
    body: "Short practices, sounds and sleep notes, from two minutes up.",
    iconName: "moon",
  },
];

const STEP_COUNT = STEPS.length;

// ─── Component ───────────────────────────────────────────────────────────────

export function OnboardingCarouselScreen({
  onComplete,
  onSkip,
  initialStep = 0,
  testID = "onboarding-carousel-screen",
}: OnboardingCarouselScreenProps): React.ReactElement {
  const { palette } = useTheme();
  const reducedMotion = useReducedMotion();

  const clampedInitial = Math.max(0, Math.min(STEP_COUNT - 1, initialStep));
  const [currentStep, setCurrentStep] = useState<number>(clampedInitial);

  const step = STEPS[currentStep];
  const isLastStep = currentStep === STEP_COUNT - 1;
  const ctaLabel = isLastStep ? "Get started" : "Continue";

  // Zoomed in or held sideways there is no room to keep the buttons still: they
  // go after the words and everything scrolls.
  const isShort = useIsShortWindow();

  const handleContinue = (): void => {
    if (isLastStep) {
      onComplete();
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const bottom = (
    <FlowFooter
      skip={onSkip ? { accessibilityLabel: "Skip onboarding", label: "Skip", onPress: onSkip } : undefined}
    >
      <MainButton
        testID="continue-button"
        label={ctaLabel}
        onPress={handleContinue}
        accessibilityLabel={isLastStep ? "Get started with Solace" : "Continue to next step"}
      />
    </FlowFooter>
  );

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={styles.screen}
    >
      <View style={styles.progress}>
        <StepProgress step={currentStep + 1} total={STEP_COUNT} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero illustration */}
        <View
          style={[styles.heroArea, isShort && styles.noHero]}
          accessibilityElementsHidden aria-hidden
          importantForAccessibility="no-hide-descendants"
        >
          {/* ConcentricRings with BreathingOrb + IconTile centered */}
          <ConcentricRings
            size={220}
            rings={4}
            tint="aurora"
            testID={`concentric-rings-step-${currentStep}`}
          >
            <BreathingOrb
              size={100}
              tint="cool"
              pulsing={!reducedMotion}
              testID={`breathing-orb-step-${currentStep}`}
            />
            <View style={styles.iconTileCenter}>
              <IconTile
                iconName={step.iconName}
                size={44}
                hue="sage"
                variant="solid"
              />
            </View>
          </ConcentricRings>
        </View>

        {/* Step copy */}
        <View style={styles.copy}>
          <Text
            testID={`step-title-${currentStep}`}
            accessibilityRole="header"
            style={[styles.title, { color: palette.warm[50] }]}
          >
            {step.titleStart}
            <Text style={styles.titleItalic}>{step.titleItalic}</Text>
            {step.titleEnd ?? ""}
          </Text>

          <Text
            style={[styles.body, { color: palette.warm[200] }]}
            accessibilityRole="text"
          >
            {step.body}
          </Text>
        </View>
        {isShort ? bottom : null}
      </ScrollView>

      {isShort ? null : bottom}
    </ScreenContainer>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  body: {
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 24,
    maxWidth: 360,
    textAlign: "center",
  },
  copy: { alignItems: "center", paddingBottom: 8, paddingHorizontal: 20, paddingTop: 24 },
  heroArea: {
    alignItems: "center",
    height: 260,
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  iconTileCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  noHero: { display: "none" },
  progress: { alignSelf: "center", maxWidth: 480, paddingHorizontal: 20, paddingTop: 16, width: "100%" },
  screen: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: "center" },
  title: {
    fontFamily: "Fraunces_400Regular",
    fontSize: 32,
    lineHeight: 38,
    marginBottom: 12,
    textAlign: "center",
  },
  titleItalic: { fontFamily: "Fraunces_400Regular_Italic", fontStyle: "italic" },
});

export default OnboardingCarouselScreen;
