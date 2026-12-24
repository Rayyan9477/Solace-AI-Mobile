/** Before the five questions: what they are, and that they can be left. */

import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { IconTile } from "@/shared/components/primitives";
import { FlowFooter, MainButton } from "@/shared/components/molecules/steps/Steps";
import { PageHeader } from "@/shared/layout/PageHeader";

// ─── Public API ──────────────────────────────────────────────────────────────

export interface AssessmentIntroScreenProps {
  onBack: () => void;
  onStart: () => void;
  onSkip?: () => void;
  testID?: string;
}

const FACTS = [
  { id: "duration", iconName: "clock", label: "About a minute" },
  { id: "privacy", iconName: "lock", label: "Stays on this device" },
  { id: "optional", iconName: "check-circle", label: "Every question can be skipped" },
] as const;

// ─── Component ───────────────────────────────────────────────────────────────

export function AssessmentIntroScreen({
  onBack,
  onStart,
  onSkip,
  testID = "assessment-intro-screen",
}: AssessmentIntroScreenProps): React.ReactElement {
  const { palette } = useTheme();

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]}>
      <PageHeader onBack={onBack} leaveLabel="Go back" />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text
          testID="headline"
          accessibilityRole="header"
          style={[styles.headline, { color: palette.warm[50] }]}
        >
          {"Let's understand "}
          <Text style={styles.headlineItalic}>where you are.</Text>
        </Text>
        <Text style={[styles.subtitle, { color: palette.warm[200] }]} accessibilityRole="text">
          Five short questions about how things are for you. There are no wrong answers.
        </Text>

        <View testID="meta-chips" style={styles.facts}>
          {FACTS.map((fact) => (
            <View key={fact.id} testID={`meta-chip-${fact.id}`} style={styles.fact}>
              <IconTile iconName={fact.iconName} size={40} hue="sage" variant="soft" />
              <Text style={[styles.factLabel, { color: palette.warm[100] }]}>{fact.label}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <FlowFooter
        skip={onSkip ? { accessibilityLabel: "Skip the questions for now", label: "Skip for now", onPress: onSkip } : undefined}
      >
        <MainButton
          testID="begin-button"
          label="Begin"
          onPress={onStart}
          accessibilityLabel="Begin the five questions"
        />
      </FlowFooter>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  fact: { alignItems: "center", flexDirection: "row", gap: 12 },
  factLabel: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 23 },
  facts: { gap: 12, marginTop: 8 },
  headline: { fontFamily: "Fraunces_400Regular", fontSize: 32, lineHeight: 38 },
  headlineItalic: { fontFamily: "Fraunces_400Regular_Italic", fontStyle: "italic" },
  scroll: {
    alignSelf: "center",
    flexGrow: 1,
    gap: 16,
    justifyContent: "center",
    maxWidth: 480,
    padding: 20,
    width: "100%",
  },
  subtitle: { fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 23 },
});

export default AssessmentIntroScreen;
