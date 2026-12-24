/** Choosing which reminders to get, and when. */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { ScreenContainer } from "@/shared/components/atoms/layout";
import { ToggleRow } from "@/shared/components/molecules/forms/ToggleRow";
import { GlassCard } from "@/shared/components/primitives";
import { REMINDER_CONTENT } from "@/shared/reminders/content";
import type { Reminder, ReminderKind } from "@/shared/reminders/reminders";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";

export interface RemindersScreenProps {
  reminders: readonly Reminder[];
  formatTime: (hour: number, minute: number) => string;
  onToggle: (kind: ReminderKind, enabled: boolean) => void;
  onChangeTime: (kind: ReminderKind) => void;
  onBack: () => void;
  /** How they will arrive, or why they will not. */
  note: string;
  noteAction?: { label: string; onPress: () => void };
}

export function RemindersScreen({
  reminders,
  formatTime,
  onToggle,
  onChangeTime,
  onBack,
  note,
  noteAction,
}: RemindersScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const twoColumns = useHasTwoColumns();
  return (
    <ScreenContainer testID="reminders-screen" backgroundColor={palette.midnight[950]} wide>
      <PageHeader title="Reminders" subtitle="A nudge, when you want one" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text
          testID="reminders-note"
          accessibilityLiveRegion="polite"
          style={[
            styles.note,
            { color: palette.warm[200], fontFamily: typography.fontFamily.sans },
          ]}
        >
          {note}
        </Text>
        {noteAction ? (
          <TouchableOpacity
            testID="reminders-note-action"
            accessibilityRole="button"
            onPress={noteAction.onPress}
            style={styles.noteAction}
          >
            <Text
              style={{ color: palette.aurora[300], fontFamily: typography.fontFamily.sansMedium }}
            >
              {noteAction.label}
            </Text>
          </TouchableOpacity>
        ) : null}
        <View style={styles.cards}>
        {reminders.map(({ enabled, hour, kind, minute }) => {
          const { description, title } = REMINDER_CONTENT[kind];
          return (
            <GlassCard key={kind} style={[styles.card, twoColumns && styles.half]}>
              <ToggleRow
                testID={`reminder-${kind}`}
                label={title}
                description={description}
                value={enabled}
                onValueChange={(next) => onToggle(kind, next)}
                style={styles.row}
              />
              {enabled ? (
                <TouchableOpacity
                  testID={`reminder-${kind}-time`}
                  accessibilityRole="button"
                  accessibilityLabel={`${title}, every day at ${formatTime(hour, minute)}. Change time`}
                  onPress={() => onChangeTime(kind)}
                  style={styles.time}
                >
                  <Text
                    style={{
                      color: palette.warm[200],
                      fontFamily: typography.fontFamily.sans,
                      fontSize: 16,
                    }}
                  >
                    {"Every day at "}
                    <Text
                      style={{
                        color: palette.aurora[300],
                        fontFamily: typography.fontFamily.sansMedium,
                      }}
                    >
                      {formatTime(hour, minute)}
                    </Text>
                  </Text>
                </TouchableOpacity>
              ) : null}
            </GlassCard>
          );
        })}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { flexBasis: "100%", flexGrow: 1, paddingVertical: 4 },
  cards: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  half: { flexBasis: "48%" },
  note: { fontSize: 16, lineHeight: 23 },
  noteAction: { alignSelf: "flex-start", justifyContent: "center", minHeight: 44 },
  row: { borderBottomWidth: 0 },
  scroll: { gap: 12, paddingBottom: 32, paddingHorizontal: 20 },
  time: { justifyContent: "center", minHeight: 44, paddingHorizontal: 16 },
});
