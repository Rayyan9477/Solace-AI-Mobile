/**
 * After the five questions: thank you, what they said, and what may help. A
 * person comes first where things sound hard.
 */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { shape } from "@/shared/theme/shape";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { GlassCard, IconTile } from "@/shared/components/primitives";
import { FlowFooter, MainButton } from "@/shared/components/molecules/steps/Steps";
import { PageHeader } from "@/shared/layout/PageHeader";
import { SUBHEADING } from "@/shared/utils/a11y";

export interface ResultStep {
  iconName: string;
  label: string;
  detail: string;
  /** Left out where there is nowhere to go from here yet. */
  onPress?: () => void;
}

export interface AssessmentResultsScreenProps {
  summary: string;
  steps: readonly ResultStep[];
  onContinue: () => void;
  /** Given when the answers sound hard: people are then offered before anything. */
  onCrisisSupport?: () => void;
  testID?: string;
}

export function AssessmentResultsScreen({
  summary,
  steps,
  onContinue,
  onCrisisSupport,
  testID = "assessment-results-screen",
}: AssessmentResultsScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const text = { color: palette.warm[200], fontFamily: typography.fontFamily.sans };
  const heading = [styles.heading, { color: palette.warm[50], fontFamily: typography.fontFamily.display }];

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]}>
      <PageHeader title="Thank you" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text testID="summary" style={[styles.summary, text, { color: palette.warm[100] }]}>
          {summary}
        </Text>

        {onCrisisSupport ? (
          <GlassCard testID="people-section" style={[styles.card, styles.people, { borderColor: palette.peach[300] }]}>
            <Text {...SUBHEADING} style={heading}>
              You don&apos;t have to carry this alone
            </Text>
            <Text style={[styles.body, text]}>
              There are people you can call or text, day and night.
            </Text>
            <TouchableOpacity
              testID="crisis-support-button"
              onPress={onCrisisSupport}
              accessibilityRole="button"
              accessibilityLabel="Talk to someone now"
              style={[styles.peopleButton, { backgroundColor: palette.peach[300] }]}
            >
              <AppIcon name="phone" size={20} color={palette.midnight[950]} />
              <Text style={[styles.peopleLabel, { color: palette.midnight[950], fontFamily: typography.fontFamily.sansSemibold }]}>
                Talk to someone now
              </Text>
            </TouchableOpacity>
          </GlassCard>
        ) : null}

        <GlassCard testID="recommendations-section" style={styles.card}>
          <Text {...SUBHEADING} style={heading}>
            What may help next
          </Text>
          {steps.map((step) => (
            <Step key={step.label} step={step} />
          ))}
        </GlassCard>

        <Text testID="medical-disclaimer" style={[styles.disclaimer, text]}>
          Not a medical diagnosis. If things feel overwhelming, please reach out to a
          professional.
        </Text>
      </ScrollView>

      <FlowFooter>
        <MainButton testID="continue-button" label="Continue" onPress={onContinue} />
      </FlowFooter>
    </ScreenContainer>
  );
}

/** A button only where there is somewhere to go. */
function Step({ step: { iconName, label, detail, onPress } }: { step: ResultStep }): React.ReactElement {
  const { palette, typography } = useTheme();
  const content = (
    <>
      <IconTile size={40} iconName={iconName} />
      <View style={styles.stepWords}>
        <Text style={[styles.body, { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium }]}>
          {label}
        </Text>
        <Text style={[styles.detail, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
          {detail}
        </Text>
      </View>
      {onPress ? <AppIcon name="chevron-forward" size={20} color={palette.warm[400]} /> : null}
    </>
  );
  if (!onPress) return <View style={styles.step}>{content}</View>;
  return (
    <TouchableOpacity
      style={styles.step}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${detail}`}
    >
      {content}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 23 },
  card: { padding: 20 },
  detail: { fontSize: 14, lineHeight: 20 },
  disclaimer: { fontSize: 14, lineHeight: 20 },
  heading: { fontSize: 22, lineHeight: 28, marginBottom: 8 },
  people: { borderWidth: 1 },
  peopleButton: {
    alignItems: "center",
    borderRadius: shape.pill,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    marginTop: 16,
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  peopleLabel: { flexShrink: 1, fontSize: 18 },
  scroll: { alignSelf: "center", gap: 16, maxWidth: 560, paddingBottom: 16, paddingHorizontal: 20, width: "100%" },
  step: { alignItems: "center", flexDirection: "row", gap: 12, minHeight: 56, paddingVertical: 6 },
  stepWords: { flex: 1, gap: 2 },
  summary: { fontSize: 18, lineHeight: 27 },
});

export default AssessmentResultsScreen;
