/**
 * What a person's entries show (prototype 23), in plain sentences, with what
 * each one is based on.
 */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  ChartTable,
  GlassCard,
  IconTile,
  ScatterPlot,
  type AxisTick,
  type ChartTableRow,
  type IconTileHue,
  type ScatterPoint,
} from "@/shared/components/primitives";
import { PageHeader } from "@/shared/layout/PageHeader";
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
  pattern?: { title: string; body: string };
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

interface InsightCardProps {
  row: InsightRow;
}

function InsightCard({ row }: InsightCardProps): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <GlassCard testID={`insight-${row.id}`} style={styles.insightRow}>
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
              { color: palette.warm[200], fontFamily: typography.fontFamily.sans },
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
  pageTitle = "What we noticed",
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
  const twoColumns = useHasTwoColumns() && insights.length > 0;

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style}
      wide={insights.length > 0}
    >
      <PageHeader testID="page" title={pageTitle} subtitle={pageSubtitle} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={twoColumns && styles.columns}>
        <View style={twoColumns && styles.mainColumn}>
        {pattern ? (
          <GlassCard testID="pattern-hero" style={styles.scatterCard}>
            <Text
              testID="pattern-title"
              {...SUBHEADING}
              style={[styles.patternTitle, { color: palette.warm[50], fontFamily: typography.fontFamily.display }]}
            >
              {pattern.title}
            </Text>
            <Text
              testID="pattern-body"
              style={[styles.patternText, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}
            >
              {pattern.body}
            </Text>
          </GlassCard>
        ) : null}

        {notYet ? (
          <GlassCard testID="insights-not-yet" style={styles.scatterCard}>
            <Text
              style={[
                styles.patternText,
                { color: palette.warm[200], fontFamily: typography.fontFamily.sans },
              ]}
            >
              {notYet}
            </Text>
          </GlassCard>
        ) : null}

        {/* Correlation scatter */}
        {scatterPoints ? (
        <GlassCard testID="scatter-card" style={styles.scatterCard}>
          <View style={styles.scatterHeader}>
            <Text
              style={[
                styles.scatterTitle,
                { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium },
              ]}
            >
              Mood and sleep
            </Text>
            <Text style={{ color: palette.warm[400], fontFamily: typography.fontFamily.sans, fontSize: 13 }}>
              {`${scatterPoints.length} days`}
            </Text>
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
  insightDesc: { fontSize: 14, lineHeight: 20, marginTop: 4 },
  insightInner: { alignItems: "flex-start", flexDirection: "row", gap: 12 },
  insightRow: { padding: 14 },
  insightTextCol: { flex: 1 },
  insightTitle: { fontSize: 16, lineHeight: 23 },
  insightsList: { gap: 10 },
  mainColumn: { flex: 3 },
  patternText: { fontSize: 16, lineHeight: 23, marginTop: 8 },
  patternTitle: { fontSize: 22, lineHeight: 29 },
  scatterCard: { marginBottom: 12, padding: 16 },
  scatterHeader: {
    alignItems: "baseline",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  scatterTitle: { fontSize: 15 },
  scroll: { paddingBottom: 32, paddingHorizontal: 20 },
  sideColumn: { flex: 2 },
});

export default MoodInsightsScreen;
