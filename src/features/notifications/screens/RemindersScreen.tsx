/** Choosing which reminders to get, and when. */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { ToggleRow } from "@/shared/components/molecules/forms/ToggleRow";
import { BracketLabel, GlassCard } from "@/shared/components/primitives";
import { REMINDER_CONTENT } from "@/shared/reminders/content";
import type { Reminder, ReminderKind } from "@/shared/reminders/reminders";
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
  return (
    <ScreenContainer testID="reminders-screen" backgroundColor={palette.midnight[950]}>
      <View style={styles.header}>
        <TouchableOpacity
          testID="back-button"
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[
            styles.back,
            { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
          ]}
        >
          <AppIcon name="arrow-left" size={18} color={palette.warm[200]} />
        </TouchableOpacity>
        <BracketLabel variant="muted">Reminders</BracketLabel>
        <View style={styles.spacer} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text
          accessibilityRole="header"
          style={[
            styles.headline,
            { color: palette.warm[50], fontFamily: typography.fontFamily.displayRegular },
          ]}
        >
          A nudge, when you want one
        </Text>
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
        {reminders.map(({ enabled, hour, kind, minute }) => {
          const { description, title } = REMINDER_CONTENT[kind];
          return (
            <GlassCard key={kind} style={styles.card}>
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
                      fontSize: 15,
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
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  back: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  card: { paddingVertical: 4 },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  headline: { fontSize: 28, lineHeight: 34 },
  note: { fontSize: 15, lineHeight: 22 },
  noteAction: { alignSelf: "flex-start", justifyContent: "center", minHeight: 44 },
  row: { borderBottomWidth: 0 },
  scroll: { gap: 12, paddingBottom: 32, paddingHorizontal: 24, paddingTop: 8 },
  spacer: { height: 44, width: 44 },
  time: { justifyContent: "center", minHeight: 44, paddingHorizontal: 16 },
});
