/**
 * SleepDashboardScreen — prototype v4.2 #11 reskin (Sprint 8 Batch C).
 *
 * Night-sky LinearGradient backdrop with StarField + lavender SmokeBlob,
 * mini-header (back / "[ Sleep ]" / more), HeroCard "Last night" duration,
 * GlassCard with SleepStagesBar + 4-col stage grid, GlassAuroraCard insight,
 * GlassCard 7-day HistoryBars, and a primary "Log last night's sleep" CTA.
 *
 * Maps to `prototypes/screens/11-sleep.js`.
 */

import React, { useMemo } from "react";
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

import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/components/atoms/buttons/Button";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  BracketLabel,
  GlassCard,
  HeroCard,
  SmokeBlob,
  StarField,
} from "@/shared/components/primitives";
import {
  HistoryBars,
  SleepStagesBar,
  type SleepHistoryDay,
} from "@/shared/components/organisms/sleep";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Defaults / fixtures
// ---------------------------------------------------------------------------

// Phase 1 (2026-07-27): `DEFAULT_ENTRY` and `DEFAULT_HISTORY` were DELETED.
// They fabricated a complete night (7h 48m, 86% quality, a full stage
// breakdown) and seven days of history, shown to every user as their own
// data — for a repository that nothing in the app can even write to. Absent
// data now renders an empty state.

const formatHM = (mins: number): { h: number; m: number } => ({
  h: Math.floor(mins / 60),
  m: mins % 60,
});

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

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

  // Truthfulness contract (Phase 1): `lastNight` and `weekHistory` used to
  // default to a complete invented night (7h 48m, 86% quality, a full stage
  // breakdown) and seven fabricated days. Since `sleep.create()` has no call
  // sites anywhere in the app, every user saw that fixture as their own data.
  // Absent data now renders an empty state.
  const hasEntry = lastNight !== undefined;
  const history = weekHistory ?? [];
  const hasHistory = history.length > 0;
  const alreadyLogged = lastNight?.label === "Last night";
  // Days with nothing logged are gaps, not nights without sleep.
  const slept = history.filter((day) => day.hours > 0);
  const averageHours =
    slept.reduce((sum, day) => sum + day.hours, 0) / Math.max(1, slept.length);

  const { h, m } = formatHM(lastNight?.durationMinutes ?? 0);
  const stages = lastNight?.stages;
  const stageRows = useMemo(
    () => [
      { id: "deep", label: "Deep", value: stages?.deep ?? 0, color: palette.lavender[300] },
      { id: "core", label: "Core", value: stages?.core ?? 0, color: palette.sage[300] },
      { id: "rem", label: "REM", value: stages?.rem ?? 0, color: palette.peach[300] },
      { id: "awake", label: "Awake", value: stages?.awake ?? 0, color: palette.warm[200] },
    ],
    [
      stages?.deep,
      stages?.core,
      stages?.rem,
      stages?.awake,
      palette.lavender,
      palette.sage,
      palette.peach,
      palette.warm,
    ],
  );

  const formatStageLabel = (mins: number): string => {
    const mh = Math.floor(mins / 60);
    const mm = mins % 60;
    return mh > 0 ? `${mh}h ${String(mm).padStart(2, "0")}m` : `${mm}m`;
  };

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={[styles.container, style]}
    >
      {/* Night sky gradient backdrop */}
      <LinearGradient
        testID="night-sky-gradient"
        colors={[palette.midnight[700], palette.midnight[800], palette.midnight[950]]}
        locations={[0, 0.35, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Stars + lavender smoke */}
      <View
        testID="star-field"
        style={styles.starField}
        pointerEvents="none"
        accessibilityElementsHidden aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        <StarField count={24} width={380} height={320} seed={11} />
      </View>
      <View
        style={styles.smokeWrap}
        pointerEvents="none"
        accessibilityElementsHidden aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        <SmokeBlob size={200} tint="lavender" opacity={0.5} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Mini-header */}
        <View style={styles.header}>
          <TouchableOpacity
            testID="back-button"
            style={[
              styles.iconBtn,
              { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
            ]}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <AppIcon name="arrow-left" size={18} color={palette.warm[100]} />
          </TouchableOpacity>

          <BracketLabel variant="muted" isHeading>Sleep</BracketLabel>

          <TouchableOpacity
            testID="more-button"
            style={[
              styles.iconBtn,
              { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
            ]}
            onPress={onMore}
            disabled={!onMore}
            accessibilityRole="button"
            accessibilityLabel="Sleep options"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <AppIcon name="more-horizontal" size={18} color={palette.warm[100]} />
          </TouchableOpacity>
        </View>

        {/* Hero last-night card — only when a night has actually been logged */}
        {!hasEntry ? (
          <HeroCard radius={24} style={styles.heroCard}>
            <GlassCard variant="strong" radius={23} style={styles.heroInner}>
              <View
                style={styles.heroBlobWrap}
                pointerEvents="none"
                accessibilityElementsHidden aria-hidden
                importantForAccessibility="no-hide-descendants"
              >
                <SmokeBlob size={180} tint="lavender" opacity={0.45} />
              </View>

              <View testID="sleep-empty-state">
                <View style={styles.heroBracketRow}>
                  <AppIcon name="moon" size={14} color={palette.lavender[300]} />
                  <BracketLabel variant="default" style={styles.heroBracket}>
                    No sleep logged
                  </BracketLabel>
                </View>

                <Text
                  accessibilityRole="header"
                  style={[
                    styles.cardTitle,
                    { color: palette.warm[50], fontFamily: typography.fontFamily.displayRegular },
                  ]}
                >
                  How did you sleep?
                </Text>
                <Text
                  style={[
                    styles.heroSchedule,
                    { color: palette.warm[400], fontFamily: typography.fontFamily.sans },
                  ]}
                >
                  Log a night to see how long you slept and your weekly trend.
                </Text>
              </View>
            </GlassCard>
          </HeroCard>
        ) : (
        <HeroCard radius={24} style={styles.heroCard}>
          <GlassCard variant="strong" radius={23} style={styles.heroInner}>
            <View
              style={styles.heroBlobWrap}
              pointerEvents="none"
              accessibilityElementsHidden aria-hidden
              importantForAccessibility="no-hide-descendants"
            >
              <SmokeBlob size={180} tint="lavender" opacity={0.45} />
            </View>

            <View style={styles.heroBracketRow}>
              <AppIcon name="moon" size={14} color={palette.lavender[300]} />
              <BracketLabel variant="default" style={styles.heroBracket}>
                {lastNight?.label ?? "Last night"}
              </BracketLabel>
            </View>

            <Text
              testID="duration-display"
              accessibilityRole="text"
              accessibilityLabel={`${h} hours ${m} minutes`}
              style={[
                styles.heroDuration,
                { color: palette.warm[50], fontFamily: typography.fontFamily.displayRegular },
              ]}
            >
              <Text>{`${h}`}</Text>
              <Text
                style={[
                  styles.heroUnit,
                  { color: palette.warm[400], fontFamily: typography.fontFamily.mono },
                ]}
              >
                h
              </Text>
              <Text>{` ${String(m).padStart(2, "0")}`}</Text>
              <Text
                style={[
                  styles.heroUnit,
                  { color: palette.warm[400], fontFamily: typography.fontFamily.mono },
                ]}
              >
                m
              </Text>
            </Text>

            <View style={styles.heroMetaRow}>
              {lastNight?.quality ? (
              <View
                style={[
                  styles.qualityChip,
                  { backgroundColor: `${palette.sage[300]}${palette.alpha[15]}` },
                ]}
              >
                <Text
                  testID="quality-text"
                  style={[
                    styles.qualityChipText,
                    { color: palette.sage[100], fontFamily: typography.fontFamily.sansMedium },
                  ]}
                >
                  Quality
                  <Text style={{ fontFamily: typography.fontFamily.mono }}>{` ${lastNight.quality}/5`}</Text>
                </Text>
              </View>
              ) : null}
              <Text
                style={[
                  styles.heroSchedule,
                  { color: palette.warm[400], fontFamily: typography.fontFamily.mono },
                ]}
              >
                {`${lastNight?.bedtime ?? ""} — ${lastNight?.wakeTime ?? ""}`}
              </Text>
            </View>
          </GlassCard>
        </HeroCard>
        )}

        {/* Sleep stages — a hypnogram is a claim about measured sleep */}
        {stages ? (
        <GlassCard radius={20} style={styles.stagesCard} testID="sleep-stages-card">
          <View style={styles.stagesHeader}>
            <Text
              style={[
                styles.cardTitle,
                { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium },
              ]}
            >
              Sleep stages
            </Text>
            <BracketLabel variant="muted">Measured</BracketLabel>
          </View>

          <SleepStagesBar
            testID="sleep-stages-bar"
            stages={[
              { type: "deep", durationMinutes: stages?.deep ?? 0 },
              { type: "light", durationMinutes: stages?.core ?? 0, label: "Core" },
              { type: "rem", durationMinutes: stages?.rem ?? 0 },
              { type: "awake", durationMinutes: stages?.awake ?? 0 },
            ]}
            showLabels={false}
          />

          <View style={styles.stagesGrid}>
            {stageRows.map((row) => (
              <View key={row.id} style={styles.stageCell}>
                <View style={styles.stageDotRow}>
                  <View style={[styles.stageDot, { backgroundColor: row.color }]} />
                  <BracketLabel variant="muted" style={styles.stageDotLabel}>
                    {row.label}
                  </BracketLabel>
                </View>
                <Text
                  style={[
                    styles.stageValue,
                    { color: palette.warm[50], fontFamily: typography.fontFamily.mono },
                  ]}
                >
                  {formatStageLabel(row.value)}
                </Text>
              </View>
            ))}
          </View>
        </GlassCard>
        ) : null}

        {/* Weekly history — only render days we actually have */}
        {hasHistory ? (
        <GlassCard radius={20} style={styles.historyCard} testID="weekly-history-card">
          <View style={styles.stagesHeader}>
            <Text
              style={[
                styles.cardTitle,
                { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium },
              ]}
            >
              7-day history
            </Text>
            <Text
              style={[
                styles.historyAvg,
                { color: palette.warm[400], fontFamily: typography.fontFamily.sans },
              ]}
            >
              Avg
              <Text style={{ color: palette.warm[200], fontFamily: typography.fontFamily.mono }}>
                {` ${averageHours.toFixed(1)}h`}
              </Text>
            </Text>
          </View>
          <View style={styles.historyBarsWrap}>
            <HistoryBars days={history} height={120} />
          </View>
        </GlassCard>
        ) : null}

        {/* CTA */}
        <Button
          testID="log-sleep-button"
          label={alreadyLogged ? "Edit last night" : "Log last night's sleep"}
          variant="primary"
          fullWidth
          onPress={onLogSleep}
          accessibilityLabel={alreadyLogged ? "Edit last night" : "Log last night's sleep"}
          leftIcon={<AppIcon name="moon" size={16} color={palette.midnight[950]} />}
          style={styles.cta}
        />
      </ScrollView>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  cardTitle: {
    fontSize: 15,
  },
  container: {
    flex: 1,
    // The stars and smoke reach past a narrow window, which then slid sideways.
    overflow: "hidden",
  },
  cta: {
    marginTop: 24,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  heroBlobWrap: {
    position: "absolute",
    right: -40,
    top: -40,
  },
  heroBracket: {
    marginLeft: 6,
  },
  heroBracketRow: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: 12,
  },
  heroCard: {
    marginBottom: 16,
  },
  heroDuration: {
    fontSize: 60,
    letterSpacing: -1.2,
    lineHeight: 72,
  },
  heroInner: {
    overflow: "hidden",
    padding: 24,
  },
  heroMetaRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  heroSchedule: {
    fontSize: 13,
  },
  heroUnit: {
    fontSize: 28,
  },
  historyAvg: {
    fontSize: 13,
  },
  historyBarsWrap: { marginTop: 12 },
  historyCard: {
    marginTop: 16,
    padding: 20,
  },
  iconBtn: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44,
    width: 44,
  },
  qualityChip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  qualityChipText: {
    fontSize: 13,
  },
  scroll: {
    paddingBottom: 40,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  smokeWrap: {
    position: "absolute",
    right: -20,
    top: 40,
  },
  stageCell: {
    flex: 1,
  },
  stageDot: {
    borderRadius: 999,
    height: 6,
    marginRight: 6,
    width: 6,
  },
  stageDotLabel: {
    fontSize: 13,
  },
  stageDotRow: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: 4,
  },
  stageValue: {
    fontSize: 13,
  },
  stagesCard: {
    padding: 20,
  },
  stagesGrid: {
    flexDirection: "row",
    gap: 8,
    marginTop: 16,
  },
  stagesHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  starField: {
    height: 320,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
});

export default SleepDashboardScreen;
