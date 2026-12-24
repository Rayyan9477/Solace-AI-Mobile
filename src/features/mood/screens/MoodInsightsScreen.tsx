/**
 * MoodInsightsScreen — prototype v4.2 #23 Mood insights reskin (Sprint 8).
 *
 * Replaces MoodAnalyticsScreen. Cosmic editorial layout: miniHeader, Fraunces
 * "What we've learned" subtitle, gradient pattern hero with BreathingOrb +
 * sparkles chip + italic key insight, ScatterPlot correlation card, and
 * supporting insight rows. Maps to `prototypes/screens/23-mood-insights.js`.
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
import { LinearGradient } from "expo-linear-gradient";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  BracketLabel,
  BreathingOrb,
  ChartTable,
  GlassCard,
  IconTile,
  ScatterPlot,
  type AxisTick,
  type ChartTableRow,
  type IconTileHue,
  type ScatterPoint,
} from "@/shared/components/primitives";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { SUBHEADING } from "@/shared/utils/a11y";
import { useTheme } from "@/shared/theme/useTheme";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface InsightRow {
  id: string;
  iconName: string;
  hue: IconTileHue;
  title: string;
  description: string;
}

export interface MoodInsightsScreenProps {
  pageTitle?: string;
  /** e.g. "From 23 days you logged" */
  pageSubtitle: string;
  /** The clearest pattern, when there is one. */
  pattern?: { title: string; body: string; high: string; low: string };
  /** One point per night slept and mood logged the next day. */
  scatterPoints?: ScatterPoint[];
  hourTicks?: readonly AxisTick[];
  /** The same days in words. */
  scatterRows?: readonly ChartTableRow[];
  insights: InsightRow[];
  /** What is still needed before patterns can show. */
  notYet?: string;
  onBack: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

const MOOD_TICKS: readonly AxisTick[] = [
  "Struggling",
  "Down",
  "Neutral",
  "Content",
  "Overjoyed",
].map((label, index) => ({ label, value: index / 4 }));

// ---------------------------------------------------------------------------
// Private subcomponents
// ---------------------------------------------------------------------------

interface PatternHeroProps {
  title: string;
  body: string;
  high: string;
  low: string;
  reducedMotion: boolean;
}

function PatternHero({
  title,
  body,
  high,
  low,
  reducedMotion,
}: PatternHeroProps): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View testID="pattern-hero" style={styles.patternHero}>
      <LinearGradient
        colors={[palette.sage[300], palette.aurora[300]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, styles.patternGradient, { opacity: 0.18 }]}
      />
      <View
        style={[styles.patternBorder, { borderColor: palette.sage[300] }]}
        pointerEvents="none"
      />
      <View style={styles.patternOrbWrapper} pointerEvents="none">
        <BreathingOrb
          testID="pattern-orb"
          size={160}
          tint="cool"
          pulsing={!reducedMotion}
        />
      </View>

      <View style={styles.patternBody}>
        <View
          style={[
            styles.patternChip,
            { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
          ]}
        >
          <AppIcon name="sparkles" size={12} color={palette.aurora[300]} />
          <Text
            style={[
              styles.patternChipText,
              { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium },
            ]}
          >
            Pattern detected
          </Text>
        </View>

        <Text
          testID="pattern-title"
          {...SUBHEADING}
          style={[
            styles.patternTitle,
            { color: palette.warm[50], fontFamily: typography.fontFamily.displayItalic },
          ]}
        >
          {title}
        </Text>

        <Text
          testID="pattern-body"
          style={[
            styles.patternText,
            { color: palette.warm[400], fontFamily: typography.fontFamily.sans },
          ]}
        >
          {body}
          {"\n"}
          <Text
            style={[
              styles.patternMono,
              { color: palette.sage[300], fontFamily: typography.fontFamily.mono },
            ]}
          >
            {high}
          </Text>
          <Text>{" / "}</Text>
          <Text
            style={[
              styles.patternMono,
              { color: palette.peach[300], fontFamily: typography.fontFamily.mono },
            ]}
          >
            {low}
          </Text>
        </Text>
      </View>
    </View>
  );
}

interface InsightCardProps {
  row: InsightRow;
}

function InsightCard({ row }: InsightCardProps): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <GlassCard testID={`insight-${row.id}`} radius={16} style={styles.insightRow}>
      <View style={styles.insightInner}>
        <IconTile iconName={row.iconName} hue={row.hue} size={36} iconSize={18} />
        <View style={styles.insightTextCol}>
          <Text
            style={[
              styles.insightTitle,
              { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium },
            ]}
          >
            {row.title}
          </Text>
          <Text
            style={[
              styles.insightDesc,
              { color: palette.warm[500], fontFamily: typography.fontFamily.sans },
            ]}
          >
            {row.description}
          </Text>
        </View>
      </View>
    </GlassCard>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MoodInsightsScreen({
  pageTitle = "What we've learned",
  pageSubtitle,
  pattern,
  scatterPoints,
  hourTicks,
  scatterRows,
  insights,
  notYet,
  onBack,
  testID = "mood-insights-screen",
  style,
}: MoodInsightsScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const reducedMotion = useReducedMotion();
  const twoColumns = useHasTwoColumns() && insights.length > 0;

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style}
      wide={insights.length > 0}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* miniHeader */}
        <View style={styles.miniHeader}>
          <TouchableOpacity
            testID="back-button"
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[
              styles.iconButton,
              { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
            ]}
          >
            <AppIcon name="chevron-left" size={18} color={palette.warm[100]} />
          </TouchableOpacity>

          <Text
            accessibilityRole="header"
            style={[
              styles.miniTitle,
              { color: palette.warm[50], fontFamily: typography.fontFamily.sansSemibold },
            ]}
          >
            Insights
          </Text>

          <View style={styles.iconButtonSpacer} />
        </View>

        <Text
          testID="page-title"
          {...SUBHEADING}
          style={[
            styles.pageTitle,
            { color: palette.warm[50], fontFamily: typography.fontFamily.displayRegular },
          ]}
        >
          {pageTitle}
        </Text>
        <Text
          testID="page-subtitle"
          style={[
            styles.pageSubtitle,
            { color: palette.warm[400], fontFamily: typography.fontFamily.sans },
          ]}
        >
          {pageSubtitle}
        </Text>

        <View style={twoColumns && styles.columns}>
        <View style={twoColumns && styles.mainColumn}>
        {pattern ? <PatternHero {...pattern} reducedMotion={reducedMotion} /> : null}

        {notYet ? (
          <GlassCard testID="insights-not-yet" radius={16} style={styles.scatterCard}>
            <Text
              style={[
                styles.pageSubtitle,
                { color: palette.warm[200], fontFamily: typography.fontFamily.sans },
              ]}
            >
              {notYet}
            </Text>
          </GlassCard>
        ) : null}

        {/* Correlation scatter */}
        {scatterPoints ? (
        <GlassCard testID="scatter-card" radius={16} style={styles.scatterCard}>
          <View style={styles.scatterHeader}>
            <Text
              style={[
                styles.scatterTitle,
                { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium },
              ]}
            >
              Mood and sleep
            </Text>
            <BracketLabel variant="muted">{`${scatterPoints.length} days`}</BracketLabel>
          </View>
          <ScatterPlot
            testID="mood-sleep-scatter"
            points={scatterPoints}
            height={220}
            xTicks={hourTicks}
            yTicks={MOOD_TICKS}
            xAxisLabel="Hours slept the night before"
            caption="Each dot is one day"
            accessibilityLabel={`Scatter plot of hours slept against mood the next day, ${scatterPoints.length} days`}
          />
          {scatterRows ? (
            <ChartTable testID="scatter-table" label="Sleep and mood, day by day" rows={scatterRows} />
          ) : null}
        </GlassCard>
        ) : null}

        </View>
        <View testID="insights-list" style={[styles.insightsList, twoColumns && styles.sideColumn]}>
          {insights.map((row) => (
            <InsightCard key={row.id} row={row} />
          ))}
        </View>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles (alphabetical within each rule)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  columns: { alignItems: "flex-start", flexDirection: "row", gap: 24 },
  iconButton: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  iconButtonSpacer: { height: 44, width: 44 },
  insightDesc: { fontSize: 13, lineHeight: 19, marginTop: 2 },
  insightInner: { alignItems: "flex-start", flexDirection: "row", gap: 12 },
  insightRow: { padding: 14 },
  insightTextCol: { flex: 1 },
  insightTitle: { fontSize: 14, lineHeight: 19 },
  insightsList: { gap: 10 },
  mainColumn: { flex: 3 },
  miniHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  miniTitle: { fontSize: 15 },
  pageSubtitle: { fontSize: 14, lineHeight: 19, marginBottom: 20, marginTop: 4 },
  pageTitle: { fontSize: 30, lineHeight: 36 },
  patternBody: { padding: 20 },
  patternBorder: {
    borderRadius: 24,
    borderWidth: 1,
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  patternChip: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    marginBottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  patternChipText: { fontSize: 13 },
  patternGradient: { borderRadius: 24 },
  patternHero: {
    borderRadius: 24,
    marginBottom: 16,
    overflow: "hidden",
    position: "relative",
  },
  patternMono: { fontSize: 13 },
  patternOrbWrapper: { opacity: 0.6, position: "absolute", right: -40, top: -40 },
  patternText: { fontSize: 13, lineHeight: 21, marginTop: 10 },
  patternTitle: { fontSize: 20, fontStyle: "italic", lineHeight: 27 },
  scatterCard: { marginBottom: 16, padding: 20 },
  scatterHeader: {
    alignItems: "baseline",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  scatterTitle: { fontSize: 15 },
  scroll: { paddingBottom: 32, paddingHorizontal: 24, paddingTop: 12 },
  sideColumn: { flex: 2 },
});

export default MoodInsightsScreen;
