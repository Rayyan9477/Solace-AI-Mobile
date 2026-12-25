/**
 * Sleep: last night in one large card, the week, and one button. Nothing is
 * shown that was not logged: without a night the page asks for one.
 */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from "react-native";

import { formatDuration } from "@/shared/utils/dates";
import { QUALITY_WORDS } from "../nights";
import { MainAction, MAIN_ACTION_SPACE } from "@/shared/components/atoms/buttons/MainAction";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { GlassCard } from "@/shared/components/primitives";
import { HistoryBars, SleepStagesBar, type SleepHistoryDay } from "@/shared/components/organisms/sleep";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";
import { shape } from "@/shared/theme/shape";

export interface SleepEntry {
  /** Total sleep duration in minutes */
  durationMinutes: number;
  /** Which night, e.g. "Last night" or "Tue, Jun 9" */
  label?: string;
  /** How it was rated, 1–5 */
  quality?: number;
  /** Bedtime display string e.g. "11:14 PM" */
  bedtime: string;
  /** Wake time display string e.g. "7:02 AM" */
  wakeTime: string;
  /** Minutes in each stage, when a tracker measured them */
  stages?: {
    deep: number;
    core: number;
    rem: number;
    awake: number;
  };
}

export interface SleepDashboardScreenProps {
  /** Last night's sleep entry — defaults provided for empty/test render. */
  lastNight?: SleepEntry;
  /** Weekly history (must be 7 days when provided). */
  weekHistory?: SleepHistoryDay[];
  onBack: () => void;
  onLogSleep: () => void;
  onMore?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function SleepDashboardScreen({
  lastNight,
  weekHistory,
  onBack,
  onLogSleep,
  onMore,
  testID = "sleep-dashboard-screen",
  style,
}: SleepDashboardScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const twoColumns = useHasTwoColumns();
  const { fontFamily } = typography;
  const soft = [styles.soft, { color: palette.warm[200], fontFamily: fontFamily.sans }];
  const heading = [styles.heading, { color: palette.warm[50], fontFamily: fontFamily.display }];

  const history = weekHistory ?? [];
  // Days with nothing logged are gaps, not nights without sleep.
  const slept = history.filter((day) => day.hours > 0);
  const averageMinutes = Math.round(
    (slept.reduce((sum, day) => sum + day.hours, 0) / Math.max(1, slept.length)) * 60,
  );
  const minutes = lastNight?.durationMinutes ?? 0;
  const word = QUALITY_WORDS[(lastNight?.quality ?? 0) - 1];
  const stages = lastNight?.stages;
  const stageRows = [
    { id: "deep", label: "Deep", value: stages?.deep ?? 0, color: palette.lavender[300] },
    { id: "core", label: "Core", value: stages?.core ?? 0, color: palette.sage[300] },
    { id: "rem", label: "REM", value: stages?.rem ?? 0, color: palette.peach[300] },
    { id: "awake", label: "Awake", value: stages?.awake ?? 0, color: palette.warm[200] },
  ];

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]} style={style} wide>
      <PageHeader title="Your sleep" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.stack, twoColumns && styles.columns]}>
          <View style={[styles.stack, twoColumns && styles.column]}>
            <GlassCard variant="strong" style={styles.card}>
              {lastNight ? (
                <>
                  <Text style={soft}>{lastNight.label ?? "Last night"}</Text>
                  <Text
                    testID="duration-display"
                    accessibilityLabel={`${Math.floor(minutes / 60)} hours ${minutes % 60} minutes`}
                    style={[styles.duration, { color: palette.warm[50], fontFamily: fontFamily.display }]}
                  >
                    {formatDuration(minutes)}
                  </Text>
                  <Text style={soft}>{`${lastNight.bedtime} to ${lastNight.wakeTime}`}</Text>
                  {word ? (
                    <Text testID="quality-text" style={[styles.word, { color: palette.lavender[300], fontFamily: fontFamily.sansSemibold }]}>
                      {`${word} night`}
                    </Text>
                  ) : null}
                </>
              ) : (
                <View testID="sleep-empty-state" style={styles.empty}>
                  <AppIcon name="moon" size={28} color={palette.lavender[300]} />
                  <Text accessibilityRole="header" style={heading}>
                    How did you sleep?
                  </Text>
                  <Text style={soft}>Log a night to see how long you slept, and your week.</Text>
                </View>
              )}
            </GlassCard>

            {stages ? (
              <GlassCard style={styles.card} testID="sleep-stages-card">
                <Text accessibilityRole="header" style={heading}>
                  Sleep stages
                </Text>
                <SleepStagesBar
                  testID="sleep-stages-bar"
                  stages={[
                    { type: "deep", durationMinutes: stages.deep },
                    { type: "light", durationMinutes: stages.core, label: "Core" },
                    { type: "rem", durationMinutes: stages.rem },
                    { type: "awake", durationMinutes: stages.awake },
                  ]}
                  showLabels={false}
                />
                <View style={styles.stages}>
                  {stageRows.map((row) => (
                    <View key={row.id} style={styles.stage}>
                      <View style={styles.stageName}>
                        <View style={[styles.dot, { backgroundColor: row.color }]} />
                        <Text style={soft}>{row.label}</Text>
                      </View>
                      <Text style={[styles.word, { color: palette.warm[50], fontFamily: fontFamily.sansMedium }]}>
                        {formatDuration(row.value)}
                      </Text>
                    </View>
                  ))}
                </View>
              </GlassCard>
            ) : null}
          </View>

          {history.length > 0 || onMore ? (
            <View style={[styles.stack, twoColumns && styles.column]}>
              {history.length > 0 ? (
                <GlassCard style={styles.card} testID="weekly-history-card">
                  <Text accessibilityRole="header" style={heading}>
                    Last 7 days
                  </Text>
                  <Text style={soft}>{`Average ${formatDuration(averageMinutes)} a night`}</Text>
                  <HistoryBars days={history} height={140} />
                </GlassCard>
              ) : null}
              {onMore ? (
                <TouchableOpacity testID="more-button" onPress={onMore} accessibilityRole="button" style={styles.link}>
                  <Text style={[styles.word, { color: palette.aurora[300], fontFamily: fontFamily.sansMedium }]}>
                    All your nights
                  </Text>
                  <AppIcon name="chevron-right" size={18} color={palette.aurora[300]} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
      </ScrollView>
      <MainAction
        testID="log-sleep-button"
        icon="moon"
        label={lastNight?.label === "Last night" ? "Edit last night" : "Log last night"}
        onPress={onLogSleep}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8, padding: 20 },
  column: { flex: 1 },
  columns: { alignItems: "flex-start", flexDirection: "row" },
  dot: { borderRadius: shape.pill, height: 8, width: 8 },
  duration: { fontSize: 48, lineHeight: 58 },
  empty: { gap: 8 },
  heading: { fontSize: 22, lineHeight: 28 },
  link: { alignItems: "center", flexDirection: "row", gap: 4, justifyContent: "center", minHeight: 44 },
  scroll: { paddingBottom: MAIN_ACTION_SPACE, paddingHorizontal: 20 },
  soft: { fontSize: 14, lineHeight: 21 },
  stack: { gap: 12 },
  stage: { flexBasis: 100, flexGrow: 1, gap: 4 },
  stageName: { alignItems: "center", flexDirection: "row", gap: 6 },
  stages: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  word: { fontSize: 16, lineHeight: 23 },
});

export default SleepDashboardScreen;
