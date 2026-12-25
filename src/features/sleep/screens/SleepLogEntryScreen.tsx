/**
 * Logging a night: when to bed, when up, and how it was. The rest is optional.
 */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { QUALITY_WORDS, formatDuration } from "../nights";
import { Button } from "@/shared/components/atoms/buttons/Button";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { Chip, GlassCard } from "@/shared/components/primitives";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";

export type SleepQuality =
  | "restless"
  | "light"
  | "okay"
  | "deep"
  | "restorative";

export interface SleepLogEntryScreenProps {
  /** Which night this is, in words. */
  nightLabel?: string;
  isLastNight?: boolean;
  onEarlier?: () => void;
  onLater?: () => void;
  /** Why it cannot be saved as it is. */
  problem?: string;
  onDelete?: () => void;
  /** Total sleep duration in minutes — e.g. 468 for 7h 48m */
  durationMinutes: number;
  /** Formatted display string e.g. "10:42 PM" */
  bedtime: string;
  /** Formatted display string e.g. "6:30 AM" */
  wokeUp: string;
  /** `null` while nobody has said. */
  quality: SleepQuality | null;
  feelings: string[];
  onClose: () => void;
  onBedtimePress?: () => void;
  onWokeUpPress?: () => void;
  onQualityChange: (_q: SleepQuality) => void;
  onFeelingsChange: (_ids: string[]) => void;
  onSave: () => void;
  testID?: string;
}

const QUALITY_STEPS: SleepQuality[] = ["restless", "light", "okay", "deep", "restorative"];

const FEELING_TAGS: { id: string; label: string }[] = [
  { id: "refreshed", label: "Refreshed" },
  { id: "groggy", label: "Groggy" },
  { id: "tired", label: "Tired" },
  { id: "energized", label: "Full of energy" },
  { id: "foggy", label: "Foggy" },
  { id: "calm", label: "Calm" },
];

export function SleepLogEntryScreen({
  nightLabel,
  isLastNight = true,
  onEarlier,
  onLater,
  problem,
  onDelete,
  durationMinutes,
  bedtime,
  wokeUp,
  quality,
  feelings,
  onClose,
  onBedtimePress,
  onWokeUpPress,
  onQualityChange,
  onFeelingsChange,
  onSave,
  testID = "sleep-log-entry-screen",
}: SleepLogEntryScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const twoColumns = useHasTwoColumns();
  const { fontFamily } = typography;
  const soft = [styles.soft, { color: palette.warm[200], fontFamily: fontFamily.sans }];
  const heading = [styles.heading, { color: palette.warm[50], fontFamily: fontFamily.display }];

  const toggle = (id: string): void =>
    onFeelingsChange(
      feelings.includes(id) ? feelings.filter((f) => f !== id) : [...feelings, id],
    );

  const times = [
    { id: "bedtime", label: "Went to bed", value: bedtime, onPress: onBedtimePress },
    { id: "woke-up", label: "Got up", value: wokeUp, onPress: onWokeUpPress },
  ];

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]} wide>
      <PageHeader
        title="Log sleep"
        subtitle={isLastNight ? "Last night" : "An earlier night"}
        onClose={onClose}
      />
      <ScrollView
        contentContainerStyle={[styles.scroll, twoColumns && styles.columns]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.stack, twoColumns && styles.column]}>
          {nightLabel ? (
            <View style={styles.nightRow}>
              <TouchableOpacity
                testID="earlier-night-button"
                style={[styles.nightStep, { backgroundColor: palette.midnight[800] }]}
                onPress={onEarlier}
                accessibilityRole="button"
                accessibilityLabel="Earlier night"
              >
                <AppIcon name="chevron-left" size={20} color={palette.warm[100]} />
              </TouchableOpacity>
              <Text
                testID="night-label"
                accessibilityLiveRegion="polite"
                style={[styles.nightLabel, { color: palette.warm[100], fontFamily: fontFamily.sans }]}
              >
                {nightLabel}
              </Text>
              {onLater ? (
                <TouchableOpacity
                  testID="later-night-button"
                  style={[styles.nightStep, { backgroundColor: palette.midnight[800] }]}
                  onPress={onLater}
                  accessibilityRole="button"
                  accessibilityLabel="Later night"
                >
                  <AppIcon name="chevron-right" size={20} color={palette.warm[100]} />
                </TouchableOpacity>
              ) : (
                <View style={styles.nightSpacer} />
              )}
            </View>
          ) : null}

          <View style={styles.times}>
            {times.map((time) => (
              <TouchableOpacity
                key={time.id}
                testID={`${time.id}-card`}
                style={[styles.time, { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] }]}
                onPress={time.onPress}
                disabled={!time.onPress}
                accessibilityRole="button"
                accessibilityLabel={`${time.label}: ${time.value}. Tap to change.`}
              >
                <Text style={soft}>{time.label}</Text>
                <Text testID={`${time.id}-value`} style={[styles.clock, { color: palette.warm[50], fontFamily: fontFamily.display }]}>
                  {time.value}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text testID="duration-display" style={[styles.duration, { color: palette.warm[200], fontFamily: fontFamily.sans }]}>
            {`${formatDuration(durationMinutes)} in bed`}
          </Text>
        </View>

        <View style={[styles.stack, twoColumns && styles.column]}>
          <Text accessibilityRole="header" style={heading}>
            How was it?
          </Text>
          <View style={styles.choices} role="radiogroup" accessibilityLabel="How was it?">
            {QUALITY_STEPS.map((step, index) => {
              const checked = step === quality;
              return (
                <TouchableOpacity
                  key={step}
                  testID={`quality-${step}`}
                  onPress={() => onQualityChange(step)}
                  accessibilityRole="radio"
                  accessibilityLabel={QUALITY_WORDS[index]}
                  {...a11yState({ checked }, "radio")}
                  style={[
                    styles.choice,
                    {
                      backgroundColor: palette.midnight[800],
                      borderColor: checked ? palette.aurora[300] : "transparent",
                    },
                  ]}
                >
                  <Text style={[styles.word, { color: palette.warm[50], fontFamily: fontFamily.sansMedium }]}>
                    {QUALITY_WORDS[index]}
                  </Text>
                  {checked ? <AppIcon name="check" size={20} color={palette.aurora[300]} /> : null}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text accessibilityRole="header" style={[...heading, styles.gap]}>
            How do you feel?
          </Text>
          <Text style={soft}>Only if you like.</Text>
          <GlassCard style={styles.feelings}>
            <View style={styles.chips}>
              {FEELING_TAGS.map(({ id, label }) => (
                <Chip
                  key={id}
                  testID={`feeling-chip-${id}`}
                  label={label}
                  selected={feelings.includes(id)}
                  onPress={() => toggle(id)}
                />
              ))}
            </View>
          </GlassCard>
          {onDelete ? (
            <Button testID="delete-night-button" label="Delete this night" variant="ghost" onPress={onDelete} />
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {problem ? (
          <Text
            testID="night-problem"
            accessibilityRole="alert"
            style={[styles.problem, { color: palette.peach[300], fontFamily: fontFamily.sans }]}
          >
            {problem}
          </Text>
        ) : null}
        <Button
          testID="save-button"
          label="Save"
          variant="primary"
          fullWidth
          onPress={onSave}
          accessibilityLabel="Save sleep log"
          disabled={Boolean(problem)}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    alignItems: "center",
    borderRadius: shape.field,
    borderWidth: 2,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    minHeight: 52,
    paddingHorizontal: 16,
  },
  choices: { gap: 8 },
  clock: { fontSize: 24, lineHeight: 30 },
  column: { flex: 1 },
  columns: { alignItems: "flex-start", flexDirection: "row", gap: 24 },
  duration: { fontSize: 16, lineHeight: 23, textAlign: "center" },
  feelings: { padding: 12 },
  footer: { gap: 8, paddingBottom: 16, paddingHorizontal: 20, paddingTop: 8 },
  gap: { marginTop: 12 },
  heading: { fontSize: 22, lineHeight: 28 },
  nightLabel: { flex: 1, fontSize: 16, lineHeight: 23, textAlign: "center" },
  nightRow: { alignItems: "center", flexDirection: "row", gap: 8 },
  nightSpacer: { width: 44 },
  nightStep: { alignItems: "center", borderRadius: shape.pill, height: 44, justifyContent: "center", width: 44 },
  problem: { fontSize: 16, lineHeight: 23, textAlign: "center" },
  scroll: { gap: 24, paddingBottom: 16, paddingHorizontal: 20 },
  soft: { fontSize: 14, lineHeight: 21 },
  stack: { gap: 12 },
  time: { borderRadius: shape.card, borderWidth: 1, flexBasis: 140, flexGrow: 1, gap: 4, padding: 16 },
  times: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  word: { flexShrink: 1, fontSize: 16, lineHeight: 23 },
});

export default SleepLogEntryScreen;
