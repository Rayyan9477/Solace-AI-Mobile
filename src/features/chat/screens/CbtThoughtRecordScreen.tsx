/**
 * A thought record in five steps (prototype 27): one question at a time, and
 * what was answered just before.
 */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { ScreenContainer } from "@/shared/components/atoms/layout";
import { Button } from "@/shared/components/atoms/buttons/Button";
import { GlassCard } from "@/shared/components/primitives";
import { CbtStepper } from "@/shared/components/organisms/chat/CbtStepper";
import { PageHeader } from "@/shared/layout/PageHeader";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState, SUBHEADING } from "@/shared/utils/a11y";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type CbtStepIndex = 1 | 2 | 3 | 4 | 5;

export type CbtField =
  | "situation"
  | "thought"
  | "emotion"
  | "reframe"
  | "action";

export interface CbtThoughtRecordScreenProps {
  /** 1-based current step (1..5). */
  currentStep: CbtStepIndex;
  situation?: string;
  thought?: string;
  selectedDistortions?: string[];
  emotion?: string;
  reframe?: string;
  action?: string;
  onTextChange: (field: CbtField, value: string) => void;
  onToggleDistortion: (label: string) => void;
  onBack: () => void;
  onNext: () => void;
  /** False while the current step is still empty. */
  canContinue?: boolean;
  /** Only for a record that was saved before. */
  onDelete?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const STEP_LABELS: readonly string[] = [
  "Situation",
  "Thought",
  "Emotion",
  "Reframe",
  "Action",
];

const STEP_FIELDS: readonly CbtField[] = [
  "situation",
  "thought",
  "emotion",
  "reframe",
  "action",
];

interface StepCopy {
  prompt: string;
  placeholder: string;
}

const STEP_COPY: Record<CbtField, StepCopy> = {
  situation: {
    prompt: "What's happening right now?",
    placeholder: "Describe the situation in a sentence or two…",
  },
  thought: {
    prompt: "What was running through your mind?",
    placeholder: "I'm going to mess this up and everyone will judge me…",
  },
  emotion: {
    prompt: "What emotion is showing up, and how strong is it?",
    placeholder: "Anxious (8/10), a little frustrated…",
  },
  reframe: {
    prompt: "If a friend felt this way, what would you tell them?",
    placeholder: "Even if I stumble, my team has my back…",
  },
  action: {
    prompt: "What is one tiny thing you can do next?",
    placeholder: "Take three slow breaths before joining the call…",
  },
};

const COGNITIVE_DISTORTIONS: readonly string[] = [
  "Catastrophizing",
  "Mind reading",
  "All-or-nothing",
  "Personalization",
  "Should statements",
];

// ---------------------------------------------------------------------------
// Distortion chip
// ---------------------------------------------------------------------------

interface DistortionChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

function DistortionChip({
  label,
  selected,
  onPress,
}: DistortionChipProps): React.ReactElement {
  const { palette } = useTheme();

  const bg = selected ? `${palette.peach[300]}26` : palette.midnight[700];
  // Light against the dark, so the choice shows without telling hues apart.
  const border = selected ? palette.peach[300] : palette.midnight[600];
  const color = selected ? palette.peach[300] : palette.warm[200];

  return (
    <TouchableOpacity
      testID={`distortion-chip-${label}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Cognitive distortion ${label}`}
      {...a11yState({ selected }, "button")}
      activeOpacity={0.85}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      style={[
        chipStyles.chip,
        { backgroundColor: bg, borderColor: border },
      ]}
    >
      <Text style={[chipStyles.label, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export function CbtThoughtRecordScreen({
  currentStep,
  situation = "",
  thought = "",
  selectedDistortions = [],
  emotion = "",
  reframe = "",
  action = "",
  onTextChange,
  onToggleDistortion,
  onBack,
  onNext,
  canContinue = true,
  onDelete,
  testID = "cbt-thought-record-screen",
  style,
}: CbtThoughtRecordScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();

  const stepIdx = currentStep - 1;
  const currentField = STEP_FIELDS[stepIdx];
  const copy = STEP_COPY[currentField];

  const valueByField: Record<CbtField, string> = {
    situation,
    thought,
    emotion,
    reframe,
    action,
  };
  const currentValue = valueByField[currentField];

  // Previous step's data (only when currentStep > 1)
  const prevField =
    currentStep > 1 ? STEP_FIELDS[stepIdx - 1] : null;
  const prevValue = prevField ? valueByField[prevField] : "";
  const prevLabel = prevField
    ? STEP_LABELS[stepIdx - 1]
    : "";

  // Stepper data (mark steps before current as completed)
  const steps = STEP_LABELS.map((label, i) => ({
    label,
    completed: i < stepIdx,
  }));

  const showDistortions = currentField === "thought";

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style as ViewStyle | undefined}
    >
      <PageHeader
        testID="step"
        title="Thought record"
        subtitle={`Step ${currentStep} of 5`}
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Stepper */}
        <View style={styles.stepperWrap}>
          <CbtStepper
            testID="cbt-stepper"
            steps={steps}
            currentIndex={stepIdx}
          />
        </View>

        {/* Previous answer card (only after step 1) */}
        {prevField && prevValue ? (
          <GlassCard testID="previous-answer-card" style={styles.previousCard}>
            <Text style={[styles.previousLabel, { color: palette.warm[400], fontFamily: typography.fontFamily.sans }]}>
              {prevLabel}
            </Text>
            <Text style={[styles.previousValue, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
              {prevValue}
            </Text>
          </GlassCard>
        ) : null}

        <Text
          testID="question-prompt"
          {...SUBHEADING}
          style={[styles.questionPrompt, { color: palette.warm[50], fontFamily: typography.fontFamily.display }]}
        >
          {copy.prompt}
        </Text>

        <TextInput
          testID="thought-input"
          accessibilityLabel={copy.prompt}
          value={currentValue}
          onChangeText={(value) => onTextChange(currentField, value)}
          placeholder={copy.placeholder}
          placeholderTextColor={palette.warm[500]}
          multiline
          textAlignVertical="top"
          style={[
            styles.textarea,
            {
              backgroundColor: palette.midnight[800],
              borderColor: palette.midnight[600],
              color: palette.warm[50],
              fontFamily: typography.fontFamily.sans,
            },
          ]}
        />

        {showDistortions ? (
          <View style={styles.distortionWrap}>
            <Text style={[styles.previousValue, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
              Any of these feel familiar?
            </Text>
            <View
              testID="distortion-chips"
              accessibilityRole="radiogroup"
              accessibilityLabel="Cognitive distortions"
              style={styles.distortionRow}
            >
              {COGNITIVE_DISTORTIONS.map((label) => (
                <DistortionChip
                  key={label}
                  label={label}
                  selected={selectedDistortions.includes(label)}
                  onPress={() => onToggleDistortion(label)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {/* Bottom CTA */}
        <Button
          testID="next-step-button"
          label={currentStep === 5 ? "Save record" : "Next step"}
          disabled={!canContinue}
          variant="primary"
          fullWidth
          onPress={onNext}
          accessibilityLabel={
            currentStep === 5 ? "Finish thought record" : "Next step"
          }
        />
        {onDelete ? (
          <Button
            testID="delete-record-button"
            label="Delete this record"
            variant="ghost"
            fullWidth
            onPress={onDelete}
          />
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  distortionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  distortionWrap: { gap: 8 },
  previousCard: { padding: 16 },
  previousLabel: { fontSize: 13, lineHeight: 18 },
  previousValue: { fontSize: 14, lineHeight: 20 },
  questionPrompt: { fontSize: 22, lineHeight: 29 },
  scroll: { gap: 16, paddingBottom: 40, paddingHorizontal: 20 },
  stepperWrap: { marginHorizontal: -16 },
  textarea: {
    borderRadius: shape.field,
    borderWidth: 1,
    fontSize: 16,
    lineHeight: 23,
    minHeight: 120,
    padding: 16,
  },
});

const chipStyles = StyleSheet.create({
  chip: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    lineHeight: 18,
  },
});

export default CbtThoughtRecordScreen;
