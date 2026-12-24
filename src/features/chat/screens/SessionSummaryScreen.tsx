/**
 * The end of a conversation (prototype 26).
 *
 * Shows only what is known: when, for how long, and what was practised in that
 * time. What it was about is for the person to write down, if they want to.
 * After a crisis nobody is congratulated, and the way to a person comes first.
 */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";
import {
  BracketLabel,
  ConcentricRings,
  GlassCard,
  IconTile,
  MOOD_LABELS,
  MOOD_LEVELS,
  MoodFace,
  type IconTileHue,
  type MoodLevel,
} from "@/shared/components/primitives";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";

export interface SummaryRow {
  readonly id: string;
  readonly iconName: string;
  readonly hue: IconTileHue;
  readonly label: string;
  /** e.g. "4 min" */
  readonly detail?: string;
  readonly onPress?: () => void;
}

export interface SessionSummaryScreenProps {
  firstName?: string;
  /** e.g. "Today · 14 min" */
  when: string;
  hadCrisis: boolean;
  /** What was done while talking, besides talking. */
  practised: readonly SummaryRow[];
  nextSteps: readonly SummaryRow[];
  mood: MoodLevel | null;
  onMoodChange: (level: MoodLevel) => void;
  note: string;
  onNoteChange: (note: string) => void;
  onSaveNote: () => void;
  isNoteSaved: boolean;
  onCrisisSupport: () => void;
  /** Back into the conversation. */
  onBack: () => void;
  onDone: () => void;
}

export function SessionSummaryScreen({
  firstName,
  when,
  hadCrisis,
  practised,
  nextSteps,
  mood,
  onMoodChange,
  note,
  onNoteChange,
  onSaveNote,
  isNoteSaved,
  onCrisisSupport,
  onBack,
  onDone,
}: SessionSummaryScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { fontFamily } = typography;
  const text = { color: palette.warm[200], fontFamily: fontFamily.sans };
  const heading = { color: palette.warm[50], fontFamily: fontFamily.sansMedium };

  return (
    <ScreenContainer testID="session-summary-screen" backgroundColor={palette.midnight[950]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <TouchableOpacity
          testID="back-button"
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to the conversation"
          style={[
            styles.back,
            { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
          ]}
        >
          <AppIcon name="arrow-left" size={18} color={palette.warm[100]} />
        </TouchableOpacity>

        {hadCrisis ? null : (
          <View style={styles.hero} testID="check-hero" aria-hidden>
            <ConcentricRings size={104} tint="sage" rings={3}>
              <View
                style={[
                  styles.check,
                  { backgroundColor: `${palette.sage[300]}26`, borderColor: `${palette.sage[300]}59` },
                ]}
              >
                <AppIcon name="check" size={28} color={palette.sage[300]} />
              </View>
            </ConcentricRings>
          </View>
        )}

        <View style={styles.center}>
          <BracketLabel variant="muted">{when}</BracketLabel>
        </View>
        <Text
          testID="summary-headline"
          accessibilityRole="header"
          style={[
            styles.headline,
            { color: palette.warm[50], fontFamily: fontFamily.displayRegular },
          ]}
        >
          {hadCrisis ? "Before you go" : firstName ? `Take care, ${firstName}.` : "Take care."}
        </Text>

        {hadCrisis ? (
          <Card testID="crisis-first">
            <Text style={[styles.body, text]}>
              Some of what you said sounded very heavy. You don&apos;t have to be alone with it. There
              are people you can talk to right now, day and night.
            </Text>
            <Button
              testID="talk-to-someone-button"
              label="Talk to someone now"
              fullWidth
              onPress={onCrisisSupport}
            />
          </Card>
        ) : null}

        {practised.length > 0 ? (
          <Card testID="practised-card">
            <Text accessibilityRole="header" style={[styles.cardTitle, heading]}>
              What you did in this time
            </Text>
            {practised.map((row) => (
              <Row key={row.id} row={row} />
            ))}
          </Card>
        ) : null}

        <Card testID="mood-card">
          <Text accessibilityRole="header" style={[styles.cardTitle, heading]}>
            How do you feel now?
          </Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Mood" style={styles.faces}>
            {MOOD_LEVELS.map((level) => (
              <TouchableOpacity
                key={level}
                testID={`mood-face-${level}`}
                onPress={() => onMoodChange(level)}
                accessibilityRole="radio"
                accessibilityLabel={MOOD_LABELS[level]}
                {...a11yState({ checked: mood === level }, "radio")}
                style={[
                  styles.face,
                  { borderColor: mood === level ? palette.aurora[300] : "transparent" },
                ]}
              >
                <MoodFace level={level} size={44} selected={mood === level} interactive />
              </TouchableOpacity>
            ))}
          </View>
          <Text accessibilityLiveRegion="polite" testID="mood-saved" style={[styles.small, text]}>
            {mood ? `${MOOD_LABELS[mood]}. Saved as a check-in.` : "Only if you want to."}
          </Text>
        </Card>

        <Card testID="note-card">
          <Text accessibilityRole="header" style={[styles.cardTitle, heading]}>
            Something you want to keep?
          </Text>
          {isNoteSaved ? (
            <Text accessibilityLiveRegion="polite" testID="note-saved" style={[styles.body, text]}>
              It&apos;s in your journal.
            </Text>
          ) : (
            <>
              <GlassInput
                testID="note"
                value={note}
                onChangeText={onNoteChange}
                placeholder="A thought, a plan, a sentence"
                accessibilityLabel="A note for your journal"
              />
              <Button
                testID="save-note-button"
                label="Save to journal"
                variant="secondary"
                fullWidth
                disabled={!note.trim()}
                onPress={onSaveNote}
              />
            </>
          )}
        </Card>

        <Card testID="next-steps-card">
          <Text accessibilityRole="header" style={[styles.cardTitle, heading]}>
            If you like, next
          </Text>
          {nextSteps.map((row) => (
            <Row key={row.id} row={row} />
          ))}
        </Card>

        <Button testID="done-button" label="Done" fullWidth onPress={onDone} />
        {hadCrisis ? null : (
          <TouchableOpacity
            testID="summary-support-link"
            onPress={onCrisisSupport}
            accessibilityRole="button"
            style={styles.link}
          >
            <Text style={{ color: palette.peach[300], fontFamily: fontFamily.sansMedium }}>
              Need to talk to someone? Crisis support
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

/** The space between lines has to be set inside: the card has its own layout. */
function Card({
  children,
  testID,
}: {
  children: React.ReactNode;
  testID: string;
}): React.ReactElement {
  return (
    <GlassCard radius={20} testID={testID}>
      <View style={styles.card}>{children}</View>
    </GlassCard>
  );
}

function Row({ row }: { row: SummaryRow }): React.ReactElement {
  const { palette, typography } = useTheme();
  const { detail, hue, iconName, id, label, onPress } = row;
  const content = (
    <>
      <IconTile iconName={iconName} hue={hue} size={36} iconSize={16} />
      <Text
        style={[
          styles.rowLabel,
          { color: palette.warm[50], fontFamily: typography.fontFamily.sans },
        ]}
      >
        {label}
      </Text>
      {detail ? (
        <Text style={{ color: palette.warm[400], fontFamily: typography.fontFamily.mono }}>
          {detail}
        </Text>
      ) : null}
      {onPress ? <AppIcon name="chevron-right" size={16} color={palette.warm[400]} /> : null}
    </>
  );
  return onPress ? (
    <TouchableOpacity
      testID={`row-${id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.row}
    >
      {content}
    </TouchableOpacity>
  ) : (
    <View testID={`row-${id}`} style={styles.row}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    alignItems: "center",
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  body: { fontSize: 15, lineHeight: 22 },
  card: { gap: 12, padding: 16 },
  cardTitle: { fontSize: 15, lineHeight: 20 },
  center: { alignItems: "center" },
  check: {
    alignItems: "center",
    borderRadius: 28,
    borderWidth: 1,
    height: 56,
    justifyContent: "center",
    width: 56,
  },
  face: { borderRadius: 28, borderWidth: 2, padding: 2 },
  faces: { flexDirection: "row", justifyContent: "space-between" },
  headline: { fontSize: 30, lineHeight: 38, textAlign: "center" },
  hero: { alignItems: "center" },
  link: { alignItems: "center", justifyContent: "center", minHeight: 44 },
  row: { alignItems: "center", flexDirection: "row", gap: 12, minHeight: 44 },
  rowLabel: { flex: 1, fontSize: 15, lineHeight: 20 },
  scroll: { gap: 16, padding: 24 },
  small: { fontSize: 13, lineHeight: 18 },
});
