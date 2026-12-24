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
  BracketLabel,
  ChartTable,
  GlassCard,
  IconTile,
  type IconTileHue,
} from "@/shared/components/primitives";
import { useTheme } from "@/shared/theme/useTheme";
import { HistoryBars, type SleepHistoryDay } from "@/shared/components/organisms/sleep";
import { a11yState } from "@/shared/utils/a11y";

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
  const body = { color: palette.warm[400], fontFamily: fontFamily.sans };

  return (
    <ScreenContainer
      testID="sleep-insights-screen"
      backgroundColor={palette.midnight[950]}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <TouchableOpacity
          testID="back-button"
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[
            styles.back,
            { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
          ]}
        >
          <AppIcon name="arrow-left" size={18} color={palette.warm[100]} />
        </TouchableOpacity>

        <BracketLabel variant="muted">Sleep</BracketLabel>
        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            { color: palette.warm[50], fontFamily: fontFamily.displayRegular },
          ]}
        >
          Your nights
        </Text>

        <View style={styles.ranges} accessibilityRole="radiogroup" accessibilityLabel="Period">
          {SLEEP_RANGES.map(({ days, label }) => {
            const selected = days === selectedRange;
            return (
              <TouchableOpacity
                key={days}
                testID={`range-${days}`}
                onPress={() => onRangeChange(days)}
                accessibilityRole="radio"
                {...a11yState({ checked: selected }, "radio")}
                accessibilityLabel={label}
                style={[
                  styles.range,
                  {
                    backgroundColor: selected ? palette.aurora[300] : palette.midnight[800],
                  },
                ]}
              >
                <Text
                  style={{
                    color: selected ? palette.midnight[950] : palette.warm[200],
                    fontFamily: fontFamily.sansMedium,
                  }}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {nightsLogged === 0 ? (
          <GlassCard radius={20} style={styles.empty} testID="sleep-insights-empty">
            <Text style={body}>No nights logged in this period.</Text>
            <TouchableOpacity
              testID="log-sleep-link"
              onPress={onLogSleep}
              accessibilityRole="button"
              style={styles.link}
            >
              <Text style={{ color: palette.aurora[300], fontFamily: fontFamily.sansMedium }}>
                Log last night
              </Text>
            </TouchableOpacity>
          </GlassCard>
        ) : (
          <>
            <Text testID="nights-logged" style={body}>
              {nightsLogged === 1 ? "From 1 night" : `From ${nightsLogged} nights`}
            </Text>
            <View style={styles.figures}>
              {figures.map(({ label, value }) => (
                <GlassCard key={label} radius={20} style={styles.figure}>
                  <BracketLabel variant="muted">{label}</BracketLabel>
                  <Text
                    style={[
                      styles.value,
                      { color: palette.warm[50], fontFamily: fontFamily.displayRegular },
                    ]}
                  >
                    {value}
                  </Text>
                </GlassCard>
              ))}
            </View>
            <GlassCard radius={20} style={styles.chart} testID="sleep-chart-card">
              <Text style={{ color: palette.warm[50], fontFamily: fontFamily.sansMedium }}>
                Hours slept
              </Text>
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
                    value: `${hours.toFixed(1)}h`,
                  }))
                  .reverse()}
              />
            </GlassCard>
            {nights.map(({ date, hours, label }) => (
              <TouchableOpacity
                key={date}
                testID={`night-${date}`}
                onPress={() => onNightPress?.(date)}
                accessibilityRole="button"
                accessibilityLabel={`${label}, ${hours}. Change or delete`}
                style={[styles.night, { borderColor: palette.midnight[700] }]}
              >
                <Text style={{ color: palette.warm[100], fontFamily: fontFamily.sans }}>{label}</Text>
                <View style={styles.nightHours}>
                  <Text style={{ color: palette.warm[50], fontFamily: fontFamily.sansMedium }}>
                    {hours}
                  </Text>
                  <AppIcon name="chevron-right" size={16} color={palette.warm[400]} />
                </View>
              </TouchableOpacity>
            ))}
          </>
        )}

        {suggestions.map((suggestion) => (
          <GlassCard
            key={suggestion.id}
            testID={`suggestion-${suggestion.id}`}
            radius={16}
            style={styles.suggestion}
          >
            <View style={styles.suggestionRow}>
              <IconTile iconName={suggestion.iconName} hue={suggestion.hue} size={40} iconSize={20} />
              <View style={styles.suggestionText}>
                <Text style={{ color: palette.warm[50], fontFamily: fontFamily.sansMedium }}>
                  {suggestion.title}
                </Text>
                <Text style={body}>{suggestion.description}</Text>
              </View>
            </View>
          </GlassCard>
        ))}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  back: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    marginBottom: 20,
    width: 44,
  },
  chart: { gap: 16, marginBottom: 12, padding: 16 },
  empty: { gap: 8, padding: 20 },
  figure: { flexBasis: 140, flexGrow: 1, gap: 8, padding: 16 },
  figures: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginVertical: 12 },
  link: { justifyContent: "center", minHeight: 44 },
  night: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 48,
  },
  nightHours: { alignItems: "center", flexDirection: "row", gap: 8 },
  range: {
    borderRadius: 999,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 16,
  },
  ranges: { flexDirection: "row", gap: 8, marginVertical: 20 },
  scroll: { paddingBottom: 32, paddingHorizontal: 24, paddingTop: 12 },
  suggestion: { marginBottom: 12, padding: 14 },
  suggestionRow: { alignItems: "center", flexDirection: "row", gap: 12 },
  suggestionText: { flex: 1, gap: 2 },
  title: { fontSize: 30, lineHeight: 36, marginTop: 4 },
  value: { fontSize: 24, lineHeight: 30 },
});
