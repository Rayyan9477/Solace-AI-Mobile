/** Sleep insights: averages over the nights a person has logged. */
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
import {
  ChartTable,
  Chip,
  GlassCard,
  IconTile,
  type IconTileHue,
} from "@/shared/components/primitives";
import { useTheme } from "@/shared/theme/useTheme";
import { HistoryBars, type SleepHistoryDay } from "@/shared/components/organisms/sleep";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { shape } from "@/shared/theme/shape";

export const SLEEP_RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
] as const;

export type SleepRangeDays = (typeof SLEEP_RANGES)[number]["days"];

export interface SleepFigure {
  label: string;
  value: string;
}

export interface SleepSuggestion {
  id: string;
  iconName: string;
  hue: IconTileHue;
  title: string;
  description: string;
}

export interface SleepInsightsScreenProps {
  selectedRange: SleepRangeDays;
  /** How many nights in the range were logged. */
  nightsLogged: number;
  figures: readonly SleepFigure[];
  /** Every day of the range, also those without a night. */
  history: readonly SleepHistoryDay[];
  suggestions: readonly SleepSuggestion[];
  onBack: () => void;
  onRangeChange: (days: SleepRangeDays) => void;
  onLogSleep: () => void;
  /** Newest first, each to be corrected or deleted. */
  nights?: readonly { date: string; hours: string; label: string }[];
  onNightPress?: (date: string) => void;
}

export function SleepInsightsScreen({
  selectedRange,
  nightsLogged,
  figures,
  history,
  suggestions,
  onBack,
  onRangeChange,
  onLogSleep,
  nights = [],
  onNightPress,
}: SleepInsightsScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { fontFamily } = typography;
  const twoColumns = useHasTwoColumns();
  const body = [styles.soft, { color: palette.warm[200], fontFamily: fontFamily.sans }];
  const strong = [styles.word, { color: palette.warm[50], fontFamily: fontFamily.sansMedium }];

  return (
    <ScreenContainer testID="sleep-insights-screen" backgroundColor={palette.midnight[950]} wide>
      <PageHeader title="Your nights" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.ranges} accessibilityRole="radiogroup" accessibilityLabel="Period">
          {SLEEP_RANGES.map(({ days, label }) => (
            <Chip
              key={days}
              testID={`range-${days}`}
              label={label}
              role="radio"
              selected={days === selectedRange}
              onPress={() => onRangeChange(days)}
            />
          ))}
        </View>

        {nightsLogged === 0 ? (
          <GlassCard style={styles.card} testID="sleep-insights-empty">
            <Text style={body}>No nights logged in this period.</Text>
            <TouchableOpacity
              testID="log-sleep-link"
              onPress={onLogSleep}
              accessibilityRole="button"
              style={styles.link}
            >
              <Text style={[styles.word, { color: palette.aurora[300], fontFamily: fontFamily.sansMedium }]}>
                Log last night
              </Text>
            </TouchableOpacity>
          </GlassCard>
        ) : (
          <View style={[styles.stack, twoColumns && styles.columns]}>
            <View style={[styles.stack, twoColumns && styles.column]}>
              <Text testID="nights-logged" style={body}>
                {nightsLogged === 1 ? "From 1 night" : `From ${nightsLogged} nights`}
              </Text>
              <View style={styles.figures}>
                {figures.map(({ label, value }) => (
                  <GlassCard key={label} style={styles.figure}>
                    <Text style={body}>{label}</Text>
                    <Text style={[styles.value, { color: palette.warm[50], fontFamily: fontFamily.display }]}>
                      {value}
                    </Text>
                  </GlassCard>
                ))}
              </View>
              <GlassCard style={styles.card} testID="sleep-chart-card">
                <Text style={strong}>Hours slept</Text>
                <HistoryBars
                  testID="sleep-history"
                  days={history}
                  height={180}
                  caption="Touch or point at a bar to see the night"
                />
                <ChartTable
                  testID="sleep-table"
                  label="Hours slept, night by night"
                  rows={history
                    .filter(({ hours }) => hours > 0)
                    .map(({ label, name, hours }) => ({
                      label: name ?? label,
                      value: `${hours.toFixed(1)} h`,
                    }))
                    .reverse()}
                />
              </GlassCard>
            </View>
            <View style={[styles.stack, twoColumns && styles.column]}>
              {suggestions.map((suggestion) => (
                <GlassCard key={suggestion.id} testID={`suggestion-${suggestion.id}`} style={styles.card}>
                  <View style={styles.suggestionRow}>
                    <IconTile iconName={suggestion.iconName} hue={suggestion.hue} size={40} iconSize={20} />
                    <View style={styles.suggestionText}>
                      <Text style={strong}>{suggestion.title}</Text>
                      <Text style={body}>{suggestion.description}</Text>
                    </View>
                  </View>
                </GlassCard>
              ))}
              {nights.map(({ date, hours, label }) => (
                <TouchableOpacity
                  key={date}
                  testID={`night-${date}`}
                  onPress={() => onNightPress?.(date)}
                  accessibilityRole="button"
                  accessibilityLabel={`${label}, ${hours}. Change or delete`}
                  style={[styles.night, { backgroundColor: palette.midnight[800] }]}
                >
                  <View style={styles.suggestionText}>
                    <Text style={body}>{label}</Text>
                    <Text style={strong}>{hours}</Text>
                  </View>
                  <AppIcon name="chevron-right" size={18} color={palette.warm[200]} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 20 },
  column: { flex: 1 },
  columns: { alignItems: "flex-start", flexDirection: "row" },
  figure: { flexBasis: 140, flexGrow: 1, gap: 4, padding: 16 },
  figures: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  link: { justifyContent: "center", minHeight: 44 },
  night: {
    alignItems: "center",
    borderRadius: shape.card,
    flexDirection: "row",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  ranges: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  scroll: { gap: 12, paddingBottom: 32, paddingHorizontal: 20 },
  soft: { fontSize: 14, lineHeight: 21 },
  stack: { gap: 12 },
  suggestionRow: { alignItems: "center", flexDirection: "row", gap: 12 },
  suggestionText: { flex: 1, gap: 2 },
  value: { fontSize: 24, lineHeight: 30 },
  word: { fontSize: 16, lineHeight: 23 },
});
