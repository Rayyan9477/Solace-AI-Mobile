/** One day's check-ins, with the notes written then. */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  GlassCard,
  MOOD_LABELS,
  MoodFace,
  type MoodLevel,
} from "@/shared/components/primitives";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";

export interface DayCheckIn {
  readonly id: string;
  /** e.g. "9:41 AM" */
  readonly time: string;
  readonly level: MoodLevel;
  readonly influences: readonly string[];
  readonly note?: string;
}

export interface MoodDayScreenProps {
  /** e.g. "Thursday, December 24" */
  dayLabel: string;
  checkIns: readonly DayCheckIn[];
  onBack: () => void;
  onChange: (id: string) => void;
  onDelete: (id: string) => void;
}

export function MoodDayScreen({
  dayLabel,
  checkIns,
  onBack,
  onChange,
  onDelete,
}: MoodDayScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { fontFamily } = typography;
  return (
    <ScreenContainer testID="mood-day-screen" backgroundColor={palette.midnight[950]}>
      <PageHeader title={dayLabel} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {checkIns.length === 0 ? (
          <Text
            testID="mood-day-empty"
            style={[styles.text, { color: palette.warm[400], fontFamily: fontFamily.sans }]}
          >
            No check-ins on this day.
          </Text>
        ) : null}
        {checkIns.map(({ id, influences, level, note, time }) => (
          <GlassCard key={id} style={styles.card} testID={`check-in-${id}`}>
            <View style={styles.row}>
              <MoodFace level={level} size={44} accessibilityLabel={MOOD_LABELS[level]} />
              <View style={styles.grow}>
                <Text
                  style={[
                    styles.mood,
                    { color: palette.warm[50], fontFamily: fontFamily.sansMedium },
                  ]}
                >
                  {MOOD_LABELS[level]}
                </Text>
                <Text style={{ color: palette.warm[400], fontFamily: fontFamily.sans }}>
                  {[time, ...influences].join(" · ")}
                </Text>
              </View>
            </View>
            {note ? (
              <Text
                style={[styles.text, { color: palette.warm[100], fontFamily: fontFamily.sans }]}
              >
                {note}
              </Text>
            ) : null}
            <View style={styles.row}>
              {[
                { color: palette.aurora[300], label: "Change", onPress: () => onChange(id) },
                { color: palette.peach[300], label: "Delete", onPress: () => onDelete(id) },
              ].map(({ color, label, onPress }) => (
                <TouchableOpacity
                  key={label}
                  testID={`${label.toLowerCase()}-${id}`}
                  onPress={onPress}
                  accessibilityRole="button"
                  accessibilityLabel={`${label} the check-in from ${time}`}
                  style={styles.action}
                >
                  <Text style={{ color, fontFamily: fontFamily.sansMedium }}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </GlassCard>
        ))}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  action: { justifyContent: "center", minHeight: 44, minWidth: 64 },
  card: { gap: 8, marginBottom: 12, padding: 16 },
  grow: { flex: 1 },
  mood: { fontSize: 16, lineHeight: 22 },
  row: { alignItems: "center", flexDirection: "row", gap: 12 },
  scroll: { paddingBottom: 24, paddingHorizontal: 20 },
  text: { fontSize: 16, lineHeight: 23 },
});
