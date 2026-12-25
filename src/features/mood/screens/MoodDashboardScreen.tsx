/**
 * MoodDashboardScreen — prototype v4.2 #06 Mood tracker reskin (Sprint 8).
 *
 * Cosmic editorial layout: bracket "Mood" + "This week" headline, calendar
 * icon button, current-mood hero with BreathingOrb + MoodFace, 7-day BarChart,
 * AI-analyzed insights list with IconTiles, and a sage/peach FAB to log a new
 * mood entry. Maps to `prototypes/screens/06-mood.js`.
 */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  BarChart,
  type BarChartBar,
  BracketLabel,
  BreathingOrb,
  GlassCard,
  IconTile,
  MoodFace,
  type IconTileHue,
  type MoodLevel,
} from "@/shared/components/primitives";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { MAIN_ACTION_SPACE, MainAction } from "@/shared/components/atoms/buttons/MainAction";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { useTheme } from "@/shared/theme/useTheme";
import { SUBHEADING } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type MoodDayHue = "sage" | "lavender" | "peach";

export interface WeeklyMoodEntry {
  day: string;
  value: number;
  hue: MoodDayHue;
  today?: boolean;
  /** In full, e.g. "Tuesday". */
  name?: string;
  /** The average, e.g. "3.5"; left out when nothing was logged. */
  valueLabel?: string;
}

export interface MoodInsight {
  id: string;
  iconName: string;
  hue: IconTileHue;
  title: string;
  description: string;
}

export interface MoodDashboardScreenProps {
  currentMoodLevel?: MoodLevel;
  currentMoodLabel?: string;
  timestampLabel?: string;
  deltaLabel?: string;
  deltaPositive?: boolean;
  weeklyData?: WeeklyMoodEntry[];
  averageScore?: string;
  insights?: MoodInsight[];
  onCalendarPress: () => void;
  /** Everything that was found, beyond the few shown here. */
  onSeeInsights?: () => void;
  onLogMood: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Default fixtures
// ---------------------------------------------------------------------------

export const DEFAULT_WEEKLY_DATA: WeeklyMoodEntry[] = [
  { day: "M", value: 0.5, hue: "sage" },
  { day: "T", value: 0.7, hue: "sage" },
  { day: "W", value: 0.3, hue: "peach" },
  { day: "T", value: 0.6, hue: "sage" },
  { day: "F", value: 0.9, hue: "sage" },
  { day: "S", value: 0.8, hue: "lavender" },
  { day: "S", value: 0.75, hue: "sage", today: true },
];

export const DEFAULT_INSIGHTS: MoodInsight[] = [
  {
    id: "trending-up",
    iconName: "trending-up",
    hue: "sage",
    title: "Mood improved 18% this week",
    description: "Your mindfulness sessions seem to help.",
  },
  {
    id: "sleep",
    iconName: "moon",
    hue: "lavender",
    title: "You feel best after 7+ hours sleep",
    description: "Consistent on weekends — try weeknights too.",
  },
  {
    id: "outdoor",
    iconName: "sun",
    hue: "peach",
    title: "Outdoor days lift your mood",
    description: "21% boost on days with sunlight.",
  },
];

// ---------------------------------------------------------------------------
// Private subcomponent — InsightCard
// ---------------------------------------------------------------------------

interface InsightCardProps {
  insight: MoodInsight;
}

function InsightCard({ insight }: InsightCardProps): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <GlassCard
      testID={`insight-${insight.id}`}
      radius={16}
      style={styles.insightRow}
    >
      <View style={styles.insightInner}>
        <IconTile iconName={insight.iconName} hue={insight.hue} size={36} iconSize={18} />
        <View style={styles.insightTextCol}>
          <Text
            style={[
              styles.insightTitle,
              { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium },
            ]}
          >
            {insight.title}
          </Text>
          <Text
            style={[
              styles.insightDesc,
              { color: palette.warm[500], fontFamily: typography.fontFamily.sans },
            ]}
          >
            {insight.description}
          </Text>
        </View>
      </View>
    </GlassCard>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MoodDashboardScreen({
  currentMoodLevel,
  currentMoodLabel,
  timestampLabel,
  deltaLabel,
  deltaPositive = true,
  weeklyData,
  averageScore,
  insights,
  onCalendarPress,
  onSeeInsights,
  onLogMood,
  testID = "mood-dashboard-screen",
  style,
}: MoodDashboardScreenProps): React.ReactElement {
  const twoColumns = useHasTwoColumns();
  const { palette, typography } = useTheme();
  const reducedMotion = useReducedMotion();

  // Truthfulness contract (Phase 1): every one of these props used to carry a
  // fabricated default — mood 4 "Content", "Today · 2:45 PM", "Avg 3.8/5",
  // seven invented bars and three "AI-analyzed" insights. A user with zero
  // entries saw all of it as their own data. Absent data now renders an empty
  // state; nothing here invents a value.
  const hasMood = currentMoodLevel !== undefined && currentMoodLevel !== null;
  const bars: BarChartBar[] = (weeklyData ?? []).map((entry) => ({
    label: entry.day,
    value: entry.value,
    highlighted: entry.today === true,
    name: entry.name,
    valueLabel: entry.valueLabel,
  }));
  const hasChartData = bars.length > 0;
  const insightList = insights ?? [];
  const hasInsights = insightList.length > 0;

  const deltaColor = deltaPositive ? palette.sage[300] : palette.peach[300];

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style}
      wide
    >
      <PageHeader
        title="Your mood"
        subtitle="This week"
        icons={[
          { icon: "calendar-days", label: "Calendar", onPress: onCalendarPress, testID: "calendar-button" },
        ]}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={twoColumns ? styles.columns : styles.stack}>
        {/* Current-mood hero */}
        <GlassCard
          testID="mood-hero-card"
          variant="strong"
          radius={24}
          style={[styles.heroCard, twoColumns && styles.column]}
        >
          <View style={styles.heroOrbWrapper} pointerEvents="none">
            <BreathingOrb
              testID="mood-hero-orb"
              size={180}
              tint="cool"
              pulsing={!reducedMotion}
            />
          </View>

          {hasMood ? (
            <View style={styles.heroRow}>
              <View style={styles.heroTextCol}>
                {timestampLabel ? (
                  <BracketLabel variant="sage" style={{ color: palette.sage[100] }}>{timestampLabel}</BracketLabel>
                ) : null}
                <Text
                  testID="mood-hero-label"
                  {...SUBHEADING}
                  style={[
                    styles.heroLabel,
                    { color: palette.warm[50], fontFamily: typography.fontFamily.displayItalic },
                  ]}
                >
                  {currentMoodLabel}
                </Text>
                {deltaLabel ? (
                  <View style={styles.deltaRow}>
                    <AppIcon
                      name={deltaPositive ? "arrow-up" : "arrow-down"}
                      size={12}
                      color={deltaColor}
                    />
                    <Text
                      testID="mood-delta-text"
                      style={[
                        styles.deltaText,
                        { color: deltaColor, fontFamily: typography.fontFamily.sansMedium },
                      ]}
                    >
                      {deltaLabel}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View
                testID="mood-hero-face"
                style={[styles.heroFaceCircle, { backgroundColor: palette.sage[700] }]}
              >
                <MoodFace
                  level={currentMoodLevel}
                  size={62}
                  accessibilityLabel={`${currentMoodLabel ?? "Current"} mood illustration`}
                />
              </View>
            </View>
          ) : (
            <View testID="mood-hero-empty" style={styles.heroTextCol}>
              <BracketLabel variant="muted">No entries yet</BracketLabel>
              <Text
                {...SUBHEADING}
                style={[
                  styles.heroLabel,
                  { color: palette.warm[50], fontFamily: typography.fontFamily.displayItalic },
                ]}
              >
                How are you?
              </Text>
              <Text
                style={[
                  styles.deltaText,
                  { color: palette.warm[400], fontFamily: typography.fontFamily.sans },
                ]}
              >
                Log your first mood to start seeing your week here.
              </Text>
            </View>
          )}
        </GlassCard>

        {/* 7-day trend */}
        <GlassCard testID="weekly-chart-card" radius={24} style={[styles.trendCard, twoColumns && styles.column]}>
          <View style={styles.trendHeaderRow}>
            <Text
              style={[
                styles.trendTitle,
                { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium },
              ]}
            >
              Last 7 days
            </Text>
            <View
              style={[
                styles.avgPill,
                { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
              ]}
            >
              <View
                style={[styles.avgDot, { backgroundColor: palette.sage[300] }]}
                pointerEvents="none"
              />
              <Text
                testID="avg-score-text"
                style={[
                  styles.avgText,
                  { color: palette.warm[50], fontFamily: typography.fontFamily.mono },
                ]}
              >
                {averageScore ? `Average ${averageScore}` : "No data"}
              </Text>
            </View>
          </View>

          {hasChartData ? (
            <BarChart
              testID="weekly-bar-chart"
              bars={bars}
              height={140}
              variant="sage"
              accessibilityLabel="7-day mood trend, from 1 to 5"
            />
          ) : (
            <View testID="weekly-chart-empty" style={styles.chartEmpty}>
              <Text
                style={[
                  styles.deltaText,
                  { color: palette.warm[400], fontFamily: typography.fontFamily.sans },
                ]}
              >
                Your week appears once you’ve logged a mood.
              </Text>
            </View>
          )}
        </GlassCard>

        </View>

        {/* Only what was found in the person's own entries. */}
        {hasInsights ? (
          <View testID="insights-section">
            <View style={styles.insightsHeader}>
              <Text
                {...SUBHEADING}
                style={[
                  styles.insightsTitle,
                  { color: palette.warm[50], fontFamily: typography.fontFamily.display },
                ]}
              >
                Insights
              </Text>
              {onSeeInsights ? (
                <TouchableOpacity
                  testID="see-insights-link"
                  onPress={onSeeInsights}
                  accessibilityRole="link"
                  accessibilityLabel="See all insights"
                  style={styles.seeAll}
                >
                  <Text
                    style={{
                      color: palette.aurora[300],
                      fontFamily: typography.fontFamily.sansMedium,
                    }}
                  >
                    See all
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <View testID="insights-list" style={[styles.insightsList, twoColumns && styles.columns]}>
              {insightList.map((insight) => (
                <View key={insight.id} style={twoColumns && styles.column}>
                  <InsightCard insight={insight} />
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <MainAction
        testID="log-mood-fab"
        icon="plus"
        label="Check in"
        onPress={onLogMood}
      />
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles (alphabetical within each rule)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  avgDot: { borderRadius: 3, height: 6, width: 6 },
  avgPill: {
    alignItems: "center",
    borderRadius: shape.tile,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  avgText: { fontSize: 13 },
  chartEmpty: { alignItems: "center", justifyContent: "center", minHeight: 140, paddingHorizontal: 8 },
  column: { flex: 1 },
  columns: { alignItems: "stretch", flexDirection: "row", gap: 16 },
  deltaRow: { alignItems: "center", flexDirection: "row", gap: 6, marginTop: 8 },
  deltaText: { fontSize: 13 },
  heroCard: { overflow: "hidden", padding: 20 },
  heroFaceCircle: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 80,
    justifyContent: "center",
    width: 80,
  },
  heroLabel: { fontSize: 44, fontStyle: "italic", lineHeight: 53, marginTop: 6 },
  heroOrbWrapper: { left: -48, opacity: 0.55, position: "absolute", top: -48 },
  heroRow: { alignItems: "flex-end", flexDirection: "row", justifyContent: "space-between" },
  heroTextCol: { flex: 1 },
  insightDesc: { fontSize: 13, lineHeight: 19, marginTop: 2 },
  insightInner: { alignItems: "flex-start", flexDirection: "row", gap: 12 },
  insightRow: { padding: 14 },
  insightTextCol: { flex: 1 },
  insightTitle: { fontSize: 14, lineHeight: 19 },
  insightsHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
    marginTop: 24,
  },
  insightsList: { gap: 10 },
  insightsTitle: { fontSize: 18, lineHeight: 24 },
  scroll: { paddingBottom: MAIN_ACTION_SPACE, paddingHorizontal: 20 },
  seeAll: { justifyContent: "center", minHeight: 44 },
  stack: { gap: 12 },
  trendCard: { padding: 20 },
  trendHeaderRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  trendTitle: { fontSize: 15 },
});

export default MoodDashboardScreen;
