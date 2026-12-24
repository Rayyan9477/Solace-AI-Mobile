/** Reading an entry (prototype 29): a narrow column, and type that is easy on the eyes. */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { ScreenContainer } from "@/shared/components/atoms/layout";
import { HashtagChip } from "@/shared/components/molecules/chips/HashtagChip";
import { MoodFace, type MoodLevel } from "@/shared/components/primitives";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface JournalEntry {
  id: string;
  date: string;
  time: string;
  /** Left out when no mood was picked. */
  moodLevel?: MoodLevel;
  moodLabel?: string;
  title: string;
  paragraphs: string[];
  tags: string[];
  wordCount: number;
  readMinutes: number;
}

export interface JournalEntryDetailScreenProps {
  entry: JournalEntry;
  onBack: () => void;
  onEdit: () => void;
  onDelete?: () => void;
  testID?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function JournalEntryDetailScreen({
  entry,
  onBack,
  onEdit,
  onDelete,
  testID = "journal-entry-detail-screen",
}: JournalEntryDetailScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { sans, sansMedium, display } = typography.fontFamily;
  const quiet = { color: palette.warm[400], fontFamily: sans };
  const words = entry.wordCount === 1 ? "1 word" : `${entry.wordCount} words`;
  const time = entry.readMinutes > 0 ? `${entry.time} · ${entry.readMinutes} min read` : entry.time;

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]}>
      <PageHeader onBack={onBack} action={{ label: "Edit", onPress: onEdit, testID: "edit-button" }} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          <Text style={[styles.meta, { color: palette.warm[200], fontFamily: sans }]}>{entry.date}</Text>
          <Text
            testID="entry-title"
            accessibilityRole="header"
            style={[styles.title, { color: palette.warm[50], fontFamily: display }]}
          >
            {entry.title}
          </Text>
          <View style={styles.moodRow}>
            {entry.moodLevel ? <MoodFace level={entry.moodLevel} size={32} /> : null}
            {entry.moodLabel ? (
              <Text style={[styles.meta, { color: palette.warm[100], fontFamily: sansMedium }]}>
                {entry.moodLabel}
              </Text>
            ) : null}
            <Text
              style={[styles.meta, quiet]}
              accessibilityLabel={
                entry.readMinutes > 0 ? `${entry.time}, ${entry.readMinutes} minute read` : entry.time
              }
            >
              {time}
            </Text>
          </View>

          <View style={styles.article} testID="entry-body">
            {entry.paragraphs.map((p, idx) => (
              <Text
                key={`paragraph-${idx}`}
                testID={`entry-paragraph-${idx}`}
                style={[styles.paragraph, { color: palette.warm[100], fontFamily: sans }]}
              >
                {p}
              </Text>
            ))}
          </View>

          {entry.tags.length > 0 ? (
            <View style={styles.tagRow} testID="tag-row" accessibilityLabel="Tags">
              {entry.tags.map((tag) => (
                <HashtagChip key={tag} testID={`tag-${tag}`} label={tag} selected />
              ))}
            </View>
          ) : null}

          <View testID="metadata-row" accessibilityRole="text" accessibilityLabel={words}>
            <Text style={[styles.meta, quiet]}>{words}</Text>
          </View>
          {onDelete ? (
            <TouchableOpacity
              testID="delete-entry-button"
              onPress={onDelete}
              accessibilityRole="button"
              style={styles.delete}
            >
              <Text style={[styles.deleteText, { color: palette.peach[300], fontFamily: sansMedium }]}>
                Delete this entry
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles (alphabetically sorted)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  article: { gap: 16, marginBottom: 24, marginTop: 24 },
  // About seventy letters to a line.
  column: { alignSelf: "center", maxWidth: 600, width: "100%" },
  delete: { alignSelf: "center", justifyContent: "center", marginTop: 24, minHeight: 44 },
  deleteText: { fontSize: 16 },
  meta: { fontSize: 14, lineHeight: 20 },
  moodRow: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  paragraph: { fontSize: 17, lineHeight: 28 },
  scroll: { paddingBottom: 40, paddingHorizontal: 20 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  title: { fontSize: 32, lineHeight: 38, marginTop: 4 },
});

export default JournalEntryDetailScreen;
