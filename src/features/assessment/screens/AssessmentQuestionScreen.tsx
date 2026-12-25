/** One question of the five, with its answers. */

import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { shape } from "@/shared/theme/shape";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { GlassCard } from "@/shared/components/primitives";
import { FlowFooter, MainButton, StepProgress } from "@/shared/components/molecules/steps/Steps";
import { PageHeader } from "@/shared/layout/PageHeader";
import { a11yState } from "@/shared/utils/a11y";

// ─── Public API ──────────────────────────────────────────────────────────────

export interface AssessmentQuestionOption {
  id: string;
  label: string;
  /** Lucide icon name for left-side icon (legacy) — optional */
  icon?: string;
}

export interface AssessmentQuestionScreenProps {
  currentStep: number;
  totalSteps: number;
  question: string;
  options: AssessmentQuestionOption[];
  onBack: () => void;
  onContinue: (answerId?: string) => void;
  onSkip?: () => void;
  /** Pre-selected option id (controlled) */
  selectedId?: string;
  /** Optional sublabel under each option's label */
  optionsSublabels?: Record<string, string>;
  testID?: string;
}

// ─── Default options ──────────────────────────────────────────────────────────

export const DEFAULT_OPTIONS: AssessmentQuestionOption[] = [
  { id: "never", label: "Never" },
  { id: "sometimes", label: "Sometimes" },
  { id: "often", label: "Often" },
  { id: "almost-always", label: "Almost always" },
];

// ─── Component ───────────────────────────────────────────────────────────────

export function AssessmentQuestionScreen({
  currentStep,
  totalSteps,
  question,
  options,
  onBack,
  onContinue,
  onSkip,
  selectedId,
  optionsSublabels,
  testID = "assessment-question-screen",
}: AssessmentQuestionScreenProps): React.ReactElement {
  const { palette } = useTheme();
  const [internalSelected, setInternalSelected] = useState<string | undefined>(
    selectedId,
  );

  // Keep internal state in sync when controlled value changes
  React.useEffect(() => {
    setInternalSelected(selectedId);
  }, [selectedId]);

  const activeId = internalSelected;
  const isContinueEnabled = activeId !== undefined;

  const handleContinue = (): void => {
    onContinue(activeId);
  };

  const handleSelect = (id: string): void => {
    setInternalSelected(id);
  };

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]}>
      <PageHeader onBack={onBack} leaveLabel="Go back" />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <StepProgress testID="progress-indicator" word="Question" step={currentStep} total={totalSteps} />

        <Text
          testID="question-text"
          accessibilityRole="header"
          style={[styles.question, { color: palette.warm[50] }]}
        >
          {question}
        </Text>

        <View testID="options-list" accessibilityRole="radiogroup" style={styles.optionsList}>
          {options.map((option) => {
            const isSelected = activeId === option.id;
            const sublabel = optionsSublabels?.[option.id];

            return (
              <TouchableOpacity
                key={option.id}
                testID={`option-${option.id}`}
                onPress={() => handleSelect(option.id)}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                {...a11yState({ checked: isSelected }, "radio")}
                activeOpacity={0.8}
              >
                <GlassCard
                  style={[styles.optionCard, isSelected && { borderColor: palette.aurora[300] }]}
                  radius={shape.field}
                >
                  <View style={styles.optionInner}>
                    <View
                      testID={`radio-circle-${option.id}`}
                      style={[
                        styles.radioCircle,
                        isSelected
                          ? { backgroundColor: palette.aurora[300], borderColor: palette.aurora[300] }
                          : { backgroundColor: "transparent", borderColor: palette.warm[400] },
                      ]}
                    >
                      {isSelected && <AppIcon name="check" size={14} color={palette.midnight[950]} />}
                    </View>

                    <View style={styles.optionLabels}>
                      <Text style={[styles.optionLabel, { color: palette.warm[50] }]}>
                        {option.label}
                      </Text>
                      {sublabel ? (
                        <Text
                          testID={`sublabel-${option.id}`}
                          style={[styles.optionSublabel, { color: palette.warm[200] }]}
                        >
                          {sublabel}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </GlassCard>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <FlowFooter
        skip={onSkip ? { accessibilityLabel: "Skip this question", label: "Skip this question", onPress: onSkip } : undefined}
      >
        <MainButton
          testID="continue-button"
          label="Continue"
          disabled={!isContinueEnabled}
          onPress={handleContinue}
          accessibilityLabel="Continue to next question"
          accessibilityState={{ disabled: !isContinueEnabled }}
        />
      </FlowFooter>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  optionCard: {
    borderColor: "transparent",
    borderWidth: 2,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  optionInner: { alignItems: "center", flexDirection: "row", gap: 12 },
  optionLabel: { fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 22 },
  optionLabels: { flex: 1 },
  optionSublabel: { fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 20, marginTop: 2 },
  optionsList: { gap: 12 },
  question: { fontFamily: "Fraunces_500Medium", fontSize: 28, lineHeight: 35 },
  radioCircle: {
    alignItems: "center",
    borderRadius: shape.pill,
    borderWidth: 2,
    flexShrink: 0,
    height: 24,
    justifyContent: "center",
    width: 24,
  },
  scroll: { alignSelf: "center", flexGrow: 1, gap: 20, maxWidth: 560, padding: 20, width: "100%" },
});

export default AssessmentQuestionScreen;
