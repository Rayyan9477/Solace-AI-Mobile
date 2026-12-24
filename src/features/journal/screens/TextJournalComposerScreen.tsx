/**
 * Writing an entry (prototype 28): a quiet sheet with the question on top. Mood
 * and tags are below and can be left out. One button saves.
 */

import React, { useMemo } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/components/atoms/buttons/Button";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { GlassCard, MoodPicker, type MoodLevel } from "@/shared/components/primitives";
import { HashtagChip } from "@/shared/components/molecules/chips/HashtagChip";
import { SuggestionCard } from "@/shared/components/molecules/cards/SuggestionCard";
import { PageHeader } from "@/shared/layout/PageHeader";
import { detectCrisisSignals } from "@/features/chat/services/crisisClassifier";
import { SUBHEADING } from "@/shared/utils/a11y";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TextJournalComposerScreenProps {
  /** Initial title */
  title: string;
  onTitleChange: (text: string) => void;
  /** Initial body */
  body: string;
  onBodyChange: (text: string) => void;
  /** Selected mood level (1-5 or null) */
  moodLevel: MoodLevel | null;
  onMoodLevelChange: (level: MoodLevel | null) => void;
  /** Selected hashtag labels */
  hashtags: string[];
  onHashtagsChange: (ids: string[]) => void;
  /** Available hashtag options */
  hashtagOptions?: string[];
  /** Optional date label, defaults to "Today" */
  dateLabel?: string;
  /** An entry that is there already, not a new one. */
  isEditing?: boolean;
  /** Suggestion to show — null hides the suggestion card */
  suggestion?: { title: string; body: string } | null;
  onSuggestionDismiss?: () => void;
  onClose: () => void;
  onSave: () => void;
  /**
   * Invoked when the rule-based crisis classifier matches the journal body
   * on save (Sprint 9 8.4 wiring). The host typically navigates to
   * `CrisisModal`. Save is NOT blocked — both happen.
   */
  onCrisisDetected?: (body: string) => void;
  testID?: string;
}

const DEFAULT_HASHTAG_OPTIONS = [
  "anxious",
  "hopeful",
  "tired",
  "grateful",
  "calm",
  "overwhelmed",
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function TextJournalComposerScreen({
  title,
  onTitleChange,
  body,
  onBodyChange,
  moodLevel,
  onMoodLevelChange,
  hashtags,
  onHashtagsChange,
  hashtagOptions = DEFAULT_HASHTAG_OPTIONS,
  dateLabel = "Today",
  isEditing = false,
  suggestion,
  onSuggestionDismiss,
  onClose,
  onSave,
  onCrisisDetected,
  testID = "text-journal-composer-screen",
}: TextJournalComposerScreenProps): React.ReactElement {
  const { palette } = useTheme();
  const { fontFamily } = useTheme().typography;

  const wordCount = useMemo(() => {
    const trimmed = body.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [body]);

  function handleMoodPress(level: MoodLevel): void {
    onMoodLevelChange(moodLevel === level ? null : level);
  }

  function handleSave(): void {
    // Sprint 9 8.4 — rule-based crisis tripwire on journal save. Fires the
    // optional callback BEFORE the host's onSave so a CrisisModal can open
    // even if save persistence is async.
    if (onCrisisDetected) {
      const detection = detectCrisisSignals(`${title}\n${body}`);
      if (detection.matched) {
        onCrisisDetected(body);
      }
    }
    onSave();
  }

  function handleHashtagPress(tag: string): void {
    if (hashtags.includes(tag)) {
      onHashtagsChange(hashtags.filter((t) => t !== tag));
    } else {
      onHashtagsChange([...hashtags, tag]);
    }
  }

  const quiet = { color: palette.warm[200], fontFamily: fontFamily.sans };

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]}>
      <PageHeader
        testID="composer"
        title={isEditing ? "Edit entry" : "New entry"}
        subtitle={dateLabel}
        onClose={onClose}
        leaveLabel="Close journal composer"
      />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {suggestion != null ? (
          <SuggestionCard
            testID="suggestion-card"
            iconName="lightbulb"
            iconHue="peach"
            title={suggestion.title}
            body={suggestion.body}
            variant="peach-border"
            onDismiss={onSuggestionDismiss}
          />
        ) : null}

        <GlassCard style={styles.sheet}>
          <Text {...SUBHEADING} style={[styles.question, { color: palette.warm[50], fontFamily: fontFamily.display }]}>
            What’s on your mind?
          </Text>
          <TextInput
            testID="title-input"
            value={title}
            onChangeText={onTitleChange}
            placeholder="Title"
            placeholderTextColor={palette.warm[500]}
            style={[
              styles.titleInput,
              { borderBottomColor: palette.midnight[600], color: palette.warm[50], fontFamily: fontFamily.sansMedium },
            ]}
            accessibilityLabel="Entry title"
            returnKeyType="next"
            blurOnSubmit={false}
          />
          <TextInput
            testID="body-input"
            value={body}
            onChangeText={onBodyChange}
            placeholder="Start anywhere"
            placeholderTextColor={palette.warm[500]}
            multiline
            textAlignVertical="top"
            style={[styles.bodyInput, { color: palette.warm[100], fontFamily: fontFamily.sans }]}
            accessibilityLabel="Journal entry body"
          />
          <Text testID="word-count" style={[styles.wordCount, { color: palette.warm[400], fontFamily: fontFamily.sans }]}>
            {`${wordCount} word${wordCount === 1 ? "" : "s"}`}
          </Text>
        </GlassCard>

        <View testID="mood-strip" style={styles.group}>
          <Text style={[styles.label, quiet]}>How do you feel? You can leave this out.</Text>
          <MoodPicker
            value={moodLevel ?? null}
            onChange={handleMoodPress}
            faceTestID="mood-level"
            accessibilityLabel="Your mood"
          />
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, quiet]}>Tags, if you like</Text>
          <View testID="hashtag-scroll" style={styles.hashtagRow} accessibilityLabel="Entry tags">
            {hashtagOptions.map((tag) => (
              <HashtagChip
                key={tag}
                testID={`hashtag-chip-${tag}`}
                label={tag}
                selected={hashtags.includes(tag)}
                onPress={() => handleHashtagPress(tag)}
              />
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button testID="save-button" label="Save" fullWidth onPress={handleSave} />
      </View>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles — properties alphabetically sorted
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  bodyInput: { fontSize: 16, lineHeight: 25, minHeight: 220, paddingVertical: 8 },
  footer: { paddingBottom: 16, paddingHorizontal: 20, paddingTop: 8 },
  group: { gap: 8 },
  hashtagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  label: { fontSize: 14, lineHeight: 20 },
  question: { fontSize: 22, lineHeight: 29 },
  scroll: { gap: 24, paddingBottom: 16, paddingHorizontal: 20 },
  sheet: { padding: 20 },
  titleInput: {
    borderBottomWidth: 1,
    fontSize: 18,
    minHeight: 48,
    paddingVertical: 8,
  },
  wordCount: { fontSize: 13, lineHeight: 18, textAlign: "right" },
});

export default TextJournalComposerScreen;
