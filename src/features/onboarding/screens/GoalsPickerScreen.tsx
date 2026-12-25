/** What someone is here for. */

import React, { useCallback } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { FlowFooter, MainButton, StepProgress } from "@/shared/components/molecules/steps/Steps";
import { PageHeader } from "@/shared/layout/PageHeader";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import {
  GlassCard,
  IconTile,
} from "@/shared/components/primitives";
import type { IconTileHue } from "@/shared/components/primitives";
import { a11yState } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

// ─── Public API ──────────────────────────────────────────────────────────────

export type GoalId =
  | "anxiety"
  | "sleep"
  | "mood"
  | "mindful"
  | "journal"
  | "stress"
  | "focus"
  | "growth";

export interface GoalsPickerScreenProps {
  /** Selected goal ids (controlled) */
  selectedGoals: GoalId[];
  onGoalsChange: (goals: GoalId[]) => void;
  onContinue: () => void;
  onBack?: () => void;
  onSkip?: () => void;
  /** Default "Continue". */
  ctaLabel?: string;
  /** Where in setting up this is. */
  step?: { number: number; total: number };
  /** In settings: what the title bar calls the page. */
  title?: string;
  testID?: string;
}

// ─── Goal definitions ─────────────────────────────────────────────────────────

interface GoalDefinition {
  id: GoalId;
  label: string;
  iconName: string;
  hue: IconTileHue;
}

const GOALS: GoalDefinition[] = [
  { id: "anxiety", label: "Anxiety", iconName: "wind", hue: "sage" },
  { id: "sleep", label: "Better sleep", iconName: "moon", hue: "lavender" },
  { id: "mood", label: "Mood lift", iconName: "sun", hue: "peach" },
  { id: "mindful", label: "Mindfulness", iconName: "lotus", hue: "sage" },
  { id: "journal", label: "Journaling", iconName: "book-open", hue: "aurora" },
  { id: "stress", label: "Stress relief", iconName: "cloud", hue: "lavender" },
  { id: "focus", label: "Focus", iconName: "target", hue: "peach" },
  { id: "growth", label: "Personal growth", iconName: "trending-up", hue: "aurora" },
];

// ─── Component ───────────────────────────────────────────────────────────────

export function GoalsPickerScreen({
  selectedGoals,
  onGoalsChange,
  onContinue,
  onBack,
  onSkip,
  ctaLabel = "Continue",
  step,
  title,
  testID = "goals-picker-screen",
}: GoalsPickerScreenProps): React.ReactElement {
  const { palette } = useTheme();
  // Honor reduced motion preference (suppress future tile press animations)
  useReducedMotion();

  const handleTilePress = useCallback(
    (id: GoalId) => {
      if (selectedGoals.includes(id)) {
        onGoalsChange(selectedGoals.filter((g) => g !== id));
      } else {
        onGoalsChange([...selectedGoals, id]);
      }
    },
    [selectedGoals, onGoalsChange],
  );

  const selectionCount = selectedGoals.length;
  const isContinueEnabled = selectionCount >= 1;

  const selectionLabel =
    selectionCount === 0
      ? "None selected"
      : selectionCount === 1
        ? "1 selected"
        : `${selectionCount} selected`;

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={styles.screen}
    >
      {onBack || title ? <PageHeader title={title} onBack={onBack} leaveLabel="Go back" /> : null}

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          {step ? <StepProgress step={step.number} total={step.total} /> : null}
          {title ? null : (
            <Text
              testID="headline"
              accessibilityRole="header"
              style={[styles.headline, { color: palette.warm[50] }]}
            >
              What brings you to Solace?
            </Text>
          )}
          <Text style={[styles.subtitle, { color: palette.warm[200] }]} accessibilityRole="text">
            {"Pick all that apply. They shape the practices on your home page."}
          </Text>
        </View>

        {/* 2×4 goal tile grid */}
        <View
          testID="goal-grid"
          style={styles.grid}
          accessibilityRole="none"
        >
          {GOALS.map((goal) => {
            const isSelected = selectedGoals.includes(goal.id);

            return (
              <TouchableOpacity
                key={goal.id}
                testID={`goal-tile-${goal.id}`}
                style={styles.tileWrapper}
                onPress={() => handleTilePress(goal.id)}
                accessibilityRole="checkbox"
                accessibilityLabel={goal.label}
                {...a11yState({ checked: isSelected }, "checkbox")}
                activeOpacity={0.8}
              >
                <GlassCard
                  style={[styles.tileCard, isSelected && { borderColor: palette.aurora[300] }]}
                >
                  {/* Selected checkmark badge */}
                  {isSelected && (
                    <View
                      testID={`tile-check-${goal.id}`}
                      style={[
                        styles.checkBadge,
                        { backgroundColor: palette.sage[300] },
                      ]}
                    >
                      <AppIcon
                        name="check"
                        size={14}
                        color={palette.midnight[950]}
                      />
                    </View>
                  )}

                  {/* Tile content */}
                  <View style={styles.tileContent}>
                    <IconTile
                      iconName={goal.iconName}
                      size={40}
                      hue={goal.hue}
                      variant={isSelected ? "solid" : "soft"}
                    />
                    <Text
                      style={[
                        styles.tileLabel,
                        { color: palette.warm[50] },
                      ]}
                    >
                      {goal.label}
                    </Text>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <FlowFooter
        skip={onSkip ? { accessibilityLabel: "Skip goals selection", label: "Skip", onPress: onSkip } : undefined}
      >
        <Text
          testID="selection-counter"
          accessibilityRole="text"
          accessibilityLiveRegion="polite"
          style={[styles.selectionCounter, { color: palette.warm[200] }]}
        >
          {selectionLabel}
        </Text>
        <MainButton
          testID="continue-button"
          label={ctaLabel}
          disabled={!isContinueEnabled}
          onPress={onContinue}
          accessibilityLabel="Continue with selected goals"
        />
      </FlowFooter>
    </ScreenContainer>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  checkBadge: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 24,
    justifyContent: "center",
    position: "absolute",
    right: 8,
    top: 8,
    width: 24,
    zIndex: 2,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  headline: { fontFamily: "Fraunces_500Medium", fontSize: 32, lineHeight: 38 },
  hero: { gap: 12, paddingBottom: 24, paddingHorizontal: 20, paddingTop: 16 },
  screen: { flex: 1 },
  scroll: { flexGrow: 1 },
  selectionCounter: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    marginBottom: 4,
    textAlign: "center",
  },
  subtitle: { fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 23 },
  tileCard: { borderColor: "transparent", borderWidth: 2, flex: 1 },
  tileContent: {
    alignItems: "center",
    flex: 1,
    gap: 10,
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 24,
  },
  tileLabel: { fontFamily: "Inter_500Medium", fontSize: 16, textAlign: "center" },
  // Two side by side on a phone, four where there is room.
  tileWrapper: { flexBasis: 128, flexGrow: 1, minHeight: 116 },
});

export default GoalsPickerScreen;
