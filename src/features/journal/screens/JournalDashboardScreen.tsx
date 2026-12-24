/**
 * The journal (prototype 08): the entries, newest first, and the way to write one.
 */

import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { MAIN_ACTION_SPACE, MainAction } from "@/shared/components/atoms/buttons/MainAction";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  GlassCard,
  IconTile,
  LineChart,
  MoodFace,
  type MoodLevel,
} from "@/shared/components/primitives";
import { useMeasuredWidth } from "@/shared/components/primitives/useChart";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { useTheme } from "@/shared/theme/useTheme";
import { SUBHEADING } from "@/shared/utils/a11y";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface JournalEntry {
  id: string;
  date: string;
  /** Left out when no mood was picked for the entry. */
  mood?: string;
  moodLevel?: MoodLevel;
  title: string;
  preview: string;
}

export interface JournalDashboardScreenProps {
  entries: JournalEntry[];
  entryCount?: number;
  /** Days in a row with an entry. */
  streakDays?: number;
  moodTrend?: MoodTrend;
  onSearch: () => void;
  onCompose: () => void;
  /** Questions to start from, offered while there is no entry. */
  prompts?: readonly string[];
  onPromptPress?: (prompt: string) => void;
  /** Left out when every entry is already shown. */
  onViewAll?: () => void;
  onEntryPress: (id: string) => void;
  testID?: string;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

interface MoodTrend {
  /** At least two days, oldest first, both axes 0–1. */
  points: { x: number; y: number }[];
  startLabel: string;
  endLabel: string;
}

function TrendChartCard({ trend }: { trend: MoodTrend }): React.ReactElement {
  const { width, onLayout } = useMeasuredWidth(280);
  const { palette, typography } = useTheme();
  const small = { color: palette.warm[400], fontFamily: typography.fontFamily.sans };
  return (
    <GlassCard testID="trend-hero" style={styles.trendCard}>
      <Text
        {...SUBHEADING}
        style={[styles.rowTitle, { color: palette.warm[50], fontFamily: typography.fontFamily.display }]}
      >
        Mood in your entries
      </Text>
      <Text style={[styles.small, small]}>Past 30 days</Text>
      <View onLayout={onLayout} style={styles.chartWrap}>
        <LineChart
          testID="mood-trend-chart"
          data={trend.points}
          width={width}
          height={96}
          variant="sage-aurora"
          accessibilityLabel="Mood in your journal entries over the past 30 days"
        />
      </View>
      <View
        style={styles.trendDateRow}
        accessibilityElementsHidden aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        {[trend.startLabel, trend.endLabel].map((label, index) => (
          <Text key={index} style={[styles.small, small]}>
            {label}
          </Text>
        ))}
      </View>
    </GlassCard>
  );
}

interface EntryRowProps {
  entry: JournalEntry;
  onPress: (id: string) => void;
}

function EntryRow({ entry, onPress }: EntryRowProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { sans, sansMedium, display } = typography.fontFamily;
  return (
    <TouchableOpacity
      testID={`entry-${entry.id}`}
      onPress={() => onPress(entry.id)}
      accessibilityRole="button"
      accessibilityLabel={[entry.title, entry.mood, entry.date].filter(Boolean).join(", ")}
    >
      <GlassCard style={styles.entryCard}>
        <Text style={[styles.small, { color: palette.warm[400], fontFamily: sans }]}>{entry.date}</Text>
        <Text style={[styles.entryTitle, { color: palette.warm[50], fontFamily: display }]} numberOfLines={2}>
          {entry.title}
        </Text>
        {entry.preview ? (
          <Text style={[styles.preview, { color: palette.warm[200], fontFamily: sans }]} numberOfLines={2}>
            {entry.preview}
          </Text>
        ) : null}
        {entry.mood ? (
          <View style={styles.moodRow}>
            {entry.moodLevel ? <MoodFace level={entry.moodLevel} size={24} /> : null}
            <Text style={[styles.small, { color: palette.warm[100], fontFamily: sansMedium }]}>
              {entry.mood}
            </Text>
          </View>
        ) : null}
      </GlassCard>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function JournalDashboardScreen({
  entries,
  entryCount,
  streakDays = 0,
  moodTrend,
  onSearch,
  onCompose,
  prompts = [],
  onPromptPress,
  onViewAll,
  onEntryPress,
  testID = "journal-dashboard-screen",
}: JournalDashboardScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const hasRoom = useHasTwoColumns();
  const total = entryCount ?? entries.length;
  const isEmpty = total === 0;
  const twoColumns = hasRoom && moodTrend !== undefined;
  const count = total === 1 ? "1 entry" : `${total} entries`;

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]} wide={twoColumns}>
      <PageHeader
        testID="journal-header"
        title="Journal"
        subtitle={
          isEmpty ? undefined : streakDays > 1 ? `${count} · ${streakDays} days in a row` : count
        }
        icons={
          isEmpty
            ? []
            : [{ icon: "search", label: "Search journal", onPress: onSearch, testID: "search-button" }]
        }
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        {isEmpty ? (
          <View testID="journal-empty" style={styles.list}>
            <Text style={[styles.invite, { color: palette.warm[100], fontFamily: typography.fontFamily.sans }]}>
              A few words are enough. What you write stays on this device.
            </Text>
            {prompts.map((prompt, index) => (
              <TouchableOpacity
                key={prompt}
                testID={`empty-prompt-${index}`}
                onPress={() => onPromptPress?.(prompt)}
                accessibilityRole="button"
                accessibilityLabel={prompt}
              >
                <GlassCard style={styles.prompt}>
                  <View style={styles.moodRow}>
                    <IconTile iconName="pen-line" hue="sage" size={36} iconSize={18} />
                    <Text
                      style={[styles.promptText, { color: palette.warm[50], fontFamily: typography.fontFamily.sans }]}
                    >
                      {prompt}
                    </Text>
                    <AppIcon name="chevron-right" size={18} color={palette.warm[400]} />
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={twoColumns ? styles.columns : styles.list}>
            <View style={[styles.list, twoColumns && styles.mainColumn]} testID="entry-list">
              {entries.map((entry) => (
                <EntryRow key={entry.id} entry={entry} onPress={onEntryPress} />
              ))}
              {onViewAll ? (
                <Button testID="view-all-link" label="Show older entries" variant="ghost" onPress={onViewAll} />
              ) : null}
            </View>
            {moodTrend ? (
              <View style={twoColumns && styles.sideColumn}>
                <TrendChartCard trend={moodTrend} />
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>

      <MainAction testID="compose-fab" icon="pen-line" label="Write" onPress={onCompose} />
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles (alphabetically sorted)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  chartWrap: { marginTop: 12 },
  columns: { alignItems: "flex-start", flexDirection: "row", gap: 24 },
  entryCard: { padding: 16 },
  entryTitle: { fontSize: 18, lineHeight: 24, marginBottom: 4, marginTop: 4 },
  invite: { fontSize: 16, lineHeight: 23, marginBottom: 12 },
  list: { gap: 12 },
  mainColumn: { flex: 3 },
  moodRow: { alignItems: "center", flexDirection: "row", gap: 8, marginTop: 8 },
  preview: { fontSize: 14, lineHeight: 20 },
  prompt: { paddingBottom: 16, paddingHorizontal: 16, paddingTop: 8 },
  promptText: { flex: 1, fontSize: 16, lineHeight: 23 },
  rowTitle: { fontSize: 18, lineHeight: 24 },
  scroll: { paddingBottom: MAIN_ACTION_SPACE, paddingHorizontal: 20 },
  sideColumn: { flex: 2 },
  small: { fontSize: 13, lineHeight: 18 },
  trendCard: { padding: 16 },
  trendDateRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
});

export default JournalDashboardScreen;
