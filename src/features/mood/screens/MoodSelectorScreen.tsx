/**
 * The check-in (prototype 21): one question and five faces with their words.
 * What played a part and a note can be left out.
 */

import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { HashtagChip } from "@/shared/components/molecules/chips/HashtagChip";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";
import { MoodPicker, type MoodLevel } from "@/shared/components/primitives";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";
import { SUBHEADING } from "@/shared/utils/a11y";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MoodSelectorScreenProps {
  /** 0–4; maps to MoodLevel 1–5 via +1 offset. `null` while nothing is chosen. */
  selectedMoodIndex: number | null;
  onBack: () => void;
  onMoodChange: (index: number) => void;
  onSetMood: () => void;
  /** IDs of currently selected influence chips */
  selectedInfluences?: string[];
  onInfluencesChange?: (ids: string[]) => void;
  note?: string;
  onNoteChange?: (text: string) => void;
  /** When the check-in being changed was made. Without it, this is a new one. */
  editingLabel?: string;
  /** Offered with the two lowest moods. */
  onCrisisSupport?: () => void;
  /** Defaults to onBack when omitted */
  onClose?: () => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

interface InfluenceItem {
  id: string;
  label: string;
}

const INFLUENCES: InfluenceItem[] = [
  { id: "sleep", label: "Sleep" },
  { id: "work", label: "Work" },
  { id: "family", label: "Family" },
  { id: "exercise", label: "Exercise" },
  { id: "food", label: "Food" },
  { id: "weather", label: "Weather" },
  { id: "friends", label: "Friends" },
  { id: "health", label: "Health" },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MoodSelectorScreen({
  selectedMoodIndex,
  onBack,
  onMoodChange,
  onSetMood,
  selectedInfluences = [],
  onInfluencesChange,
  note = "",
  onNoteChange,
  editingLabel,
  onCrisisSupport,
  onClose,
}: MoodSelectorScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { display, sans, sansMedium } = typography.fontFamily;

  const moodLevel =
    selectedMoodIndex === null
      ? null
      : (Math.min(Math.max(selectedMoodIndex + 1, 1), 5) as MoodLevel);

  const handleInfluenceToggle = (id: string): void => {
    if (!onInfluencesChange) return;
    const next = selectedInfluences.includes(id)
      ? selectedInfluences.filter((i) => i !== id)
      : [...selectedInfluences, id];
    onInfluencesChange(next);
  };

  const label = [styles.label, { color: palette.warm[200], fontFamily: sans }];

  return (
    <ScreenContainer testID="mood-selector-screen" backgroundColor={palette.midnight[950]}>
      <PageHeader
        onClose={onClose ?? onBack}
        leaveLabel="Close daily check-in"
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.question}>
          {editingLabel ? <Text style={label}>{editingLabel}</Text> : null}
          <Text accessibilityRole="header" style={[styles.headline, { color: palette.warm[50], fontFamily: display }]}>
            {editingLabel ? "How were you then?" : "How are you right now?"}
          </Text>
        </View>

        <MoodPicker
          isList
          testID="mood-intensity-radiogroup"
          faceTestID="mood-radio"
          value={moodLevel}
          onChange={(level) => onMoodChange(level - 1)}
          accessibilityLabel="Mood intensity"
        />

        {moodLevel !== null && moodLevel <= 2 && onCrisisSupport ? (
          <TouchableOpacity
            testID="mood-support-link"
            onPress={onCrisisSupport}
            accessibilityRole="button"
            style={styles.supportLink}
          >
            <Text style={[styles.supportText, { color: palette.peach[300], fontFamily: sansMedium }]}>
              Would it help to talk to someone? Support is here, day and night
            </Text>
          </TouchableOpacity>
        ) : null}

        <View style={styles.group}>
          <Text {...SUBHEADING} style={[styles.groupTitle, { color: palette.warm[50], fontFamily: display }]}>
            If you like
          </Text>
          <Text style={label}>What played a part?</Text>
          <View
            testID="influence-chips-grid"
            style={styles.chipsGrid}
            role="group"
            accessibilityLabel="What's influencing you? Select all that apply."
          >
            {INFLUENCES.map((item) => (
              <HashtagChip
                key={item.id}
                testID={`influence-chip-${item.id}`}
                label={item.label}
                isTag={false}
                selected={selectedInfluences.includes(item.id)}
                onPress={() => handleInfluenceToggle(item.id)}
              />
            ))}
          </View>
          <GlassInput
            testID="mood-note-input"
            value={note}
            onChangeText={onNoteChange ?? (() => undefined)}
            placeholder="What's on your mind?"
            accessibilityLabel="Add a note about how you're feeling"
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button testID="log-mood-button" label="Save" size="lg" fullWidth onPress={onSetMood} />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  chipsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  footer: { paddingBottom: 16, paddingHorizontal: 20, paddingTop: 8 },
  group: { gap: 12, marginTop: 8 },
  groupTitle: { fontSize: 22, lineHeight: 29 },
  headline: { fontSize: 32, lineHeight: 38 },
  label: { fontSize: 14, lineHeight: 20 },
  question: { gap: 4 },
  scroll: { gap: 16, paddingBottom: 16, paddingHorizontal: 20 },
  supportLink: { justifyContent: "center", minHeight: 44 },
  supportText: { fontSize: 16, lineHeight: 23, textAlign: "center" },
});

export default MoodSelectorScreen;
