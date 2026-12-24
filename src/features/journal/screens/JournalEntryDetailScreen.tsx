/**
 * JournalEntryDetailScreen — prototype v4.2 #29 reskin (Sprint 8).
 *
 * Visual ref: prototypes/screens/29-journal-detail.js
 * - miniHeader (back · centered date · edit)
 * - Mood badge row (MoodFace 52 + sage bracket label + monospace meta)
 * - Fraunces 30 light title
 * - Article body (3 paragraphs warm-200 leading 1.7) + gratitude bulleted list
 * - GlassAuroraCard "Solace noticed" insight
 * - HashtagChip row (sage variant)
 * - Metadata footer divider with words / HR / weather monospace stats
 */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { HashtagChip } from "@/shared/components/molecules/chips/HashtagChip";
import {
  AuroraHairline,
  BracketLabel,
  GlassAuroraCard,
  MoodFace,
  type MoodLevel,
} from "@/shared/components/primitives";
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
  const { palette } = useTheme();

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* ---------------------------------------------------------------- */}
        {/* Mini header                                                       */}
        {/* ---------------------------------------------------------------- */}
        <View style={styles.miniHeader}>
          <TouchableOpacity
            testID="back-button"
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={{ bottom: 8, left: 8, right: 8, top: 8 }}
            style={[
              styles.iconButton,
              {
                backgroundColor: palette.midnight[800],
                borderColor: palette.midnight[600],
              },
            ]}
          >
            <AppIcon name="arrow-left" size={18} color={palette.warm[200]} />
          </TouchableOpacity>

          <BracketLabel variant="muted" style={styles.dateLabel}>
            {entry.date}
          </BracketLabel>

          <TouchableOpacity
            testID="edit-button"
            onPress={onEdit}
            accessibilityRole="button"
            accessibilityLabel="Edit entry"
            hitSlop={{ bottom: 8, left: 8, right: 8, top: 8 }}
            style={[
              styles.iconButton,
              {
                backgroundColor: palette.midnight[800],
                borderColor: palette.midnight[600],
              },
            ]}
          >
            <AppIcon name="edit-3" size={18} color={palette.warm[400]} />
          </TouchableOpacity>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Mood badge + meta                                                  */}
        {/* ---------------------------------------------------------------- */}
        <View style={styles.moodRow}>
          {entry.moodLevel ? <MoodFace level={entry.moodLevel} size={52} /> : null}
          <View style={styles.moodMeta}>
            {entry.moodLabel ? (
              <BracketLabel variant="sage">{entry.moodLabel}</BracketLabel>
            ) : null}
            <Text
              style={[styles.moodTime, { color: palette.warm[500] }]}
              accessibilityLabel={
                entry.readMinutes > 0 ? `${entry.time}, ${entry.readMinutes} minute read` : entry.time
              }
            >
              {entry.readMinutes > 0 ? `${entry.time} · ${entry.readMinutes} min read` : entry.time}
            </Text>
          </View>
        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Title                                                              */}
        {/* ---------------------------------------------------------------- */}
        <Text
          testID="entry-title"
          accessibilityRole="header"
          style={[styles.title, { color: palette.warm[50] }]}
        >
          {entry.title}
        </Text>

        {/* ---------------------------------------------------------------- */}
        {/* Body                                                               */}
        {/* ---------------------------------------------------------------- */}
        <View style={styles.article} testID="entry-body">
          {entry.paragraphs.map((p, idx) => (
            <Text
              key={`paragraph-${idx}`}
              testID={`entry-paragraph-${idx}`}
              style={[styles.paragraph, { color: palette.warm[200] }]}
            >
              {p}
            </Text>
          ))}

        </View>

        {/* ---------------------------------------------------------------- */}
        {/* Tags                                                               */}
        {/* ---------------------------------------------------------------- */}
        {entry.tags.length > 0 ? (
          <View
            style={styles.tagRow}
            testID="tag-row"
            accessibilityLabel="Tags"
          >
            {entry.tags.map((tag) => (
              <HashtagChip
                key={tag}
                testID={`tag-${tag}`}
                label={tag}
                selected
              />
            ))}
          </View>
        ) : null}

        {/* ---------------------------------------------------------------- */}
        {/* Metadata footer                                                    */}
        {/* ---------------------------------------------------------------- */}
        <AuroraHairline style={styles.metadataDivider} />
        <View
          style={styles.metadataRow}
          testID="metadata-row"
          accessibilityRole="text"
          accessibilityLabel={entry.wordCount === 1 ? "1 word" : `${entry.wordCount} words`}
        >
          <Text style={[styles.metadataText, { color: palette.warm[500] }]}>
            {entry.wordCount === 1 ? "1 word" : `${entry.wordCount} words`}
          </Text>
        </View>
        {onDelete ? (
          <TouchableOpacity
            testID="delete-entry-button"
            onPress={onDelete}
            accessibilityRole="button"
            style={styles.delete}
          >
            <Text style={[styles.deleteText, { color: palette.peach[300] }]}>Delete this entry</Text>
          </TouchableOpacity>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles (alphabetically sorted)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  article: {
    gap: 12,
    marginTop: 20,
  },
  container: {
    flex: 1,
  },
  dateLabel: {
    flex: 1,
    textAlign: "center",
  },
  delete: { alignSelf: "center", justifyContent: "center", marginTop: 24, minHeight: 44 },
  deleteText: { fontFamily: "Inter_500Medium", fontSize: 15 },
  gratitudeBullet: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    width: 16,
  },
  gratitudeList: {
    gap: 6,
    paddingLeft: 4,
  },
  gratitudeRow: {
    flexDirection: "row",
  },
  gratitudeText: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 23,
  },
  iconButton: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  insightBody: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 21,
    marginTop: 8,
  },
  insightCard: {
    marginTop: 24,
  },
  insightHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  insightInner: {
    padding: 16,
  },
  metaDot: {
    borderRadius: 2,
    height: 3,
    opacity: 0.5,
    width: 3,
  },
  metadataAccent: {
    fontFamily: "FiraCode_400Regular",
    fontSize: 13,
  },
  metadataDivider: {
    marginTop: 24,
  },
  metadataRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    marginTop: 16,
  },
  metadataText: {
    fontFamily: "FiraCode_400Regular",
    fontSize: 13,
  },
  miniHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    paddingTop: 4,
  },
  moodMeta: {
    flex: 1,
    gap: 4,
  },
  moodRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    marginTop: 24,
  },
  moodTime: {
    fontFamily: "FiraCode_400Regular",
    fontSize: 13,
  },
  paragraph: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 23,
  },
  scroll: {
    paddingBottom: 40,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 18,
  },
  title: {
    fontFamily: "Fraunces_400Regular",
    fontSize: 30,
    lineHeight: 36,
    marginTop: 20,
  },
});

export default JournalEntryDetailScreen;
