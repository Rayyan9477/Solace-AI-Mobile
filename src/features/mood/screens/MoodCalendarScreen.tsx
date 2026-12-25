/** The month at a glance (prototype 22): a face on every day with a check-in. */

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

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  ChartTable,
  GlassCard,
  HeatmapGrid,
  type HeatmapCell,
  IconTile,
  MoodFeatures,
  type MoodLevel,
} from "@/shared/components/primitives";
import { useMeasuredWidth } from "@/shared/components/primitives/useChart";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { useTheme } from "@/shared/theme/useTheme";
import { SUBHEADING, a11yState } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Heatmap mood level — 0-4 (Struggling..Overjoyed) or null = no entry. */
export type CalendarMoodLevel = 0 | 1 | 2 | 3 | 4 | null;

export interface MoodCalendarEntry {
  /** 1-based day of month. */
  day: number;
  level: CalendarMoodLevel;
  isToday?: boolean;
}

export interface MoodCalendarScreenProps {
  /** 0-based month index. */
  month: number;
  year: number;
  /** Logged days of this month. */
  entries: MoodCalendarEntry[];
  summaryTitle?: string;
  /** e.g. "12 days logged · mostly content" */
  summarySubtitle: string;
  /** Comparison with the month before; left out when there is too little data. */
  highlight?: { title: string; subtitle: string; improved: boolean };
  onBack: () => void;
  onPreviousMonth: () => void;
  /** Left out for the current month. */
  onNextMonth?: () => void;
  onChangeView?: () => void;
  /** With `YYYY-MM-DD`. Only days with a check-in can be opened. */
  onDayPress?: (date: string) => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const SMALLEST_CELL = 26;
const USUAL_CELL = 36;
const LARGEST_CELL = 84;
/** Around and between seven squares: the card's edge, then two on either side. */
const GRID_MARGINS = 20 + 28;

const WEEKDAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

interface LegendItem {
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  hue: "lavender" | "warm" | "sage" | "peach";
  shade: 100 | 200 | 300 | 500;
}

const LEGEND_ITEMS: readonly LegendItem[] = [
  { level: 0, label: "Struggling", hue: "lavender", shade: 500 },
  { level: 1, label: "Down", hue: "lavender", shade: 300 },
  { level: 2, label: "Neutral", hue: "warm", shade: 200 },
  { level: 3, label: "Content", hue: "sage", shade: 300 },
  { level: 4, label: "Overjoyed", hue: "peach", shade: 300 },
] as const;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function buildCells(
  year: number,
  month: number,
  entries: MoodCalendarEntry[],
): { cells: (HeatmapCell | null)[]; weeks: number } {
  const total = daysInMonth(year, month);
  const byDay = new Map<number, MoodCalendarEntry>();
  entries.forEach((e) => byDay.set(e.day, e));

  const cells: HeatmapCell[] = [];
  for (let d = 1; d <= total; d++) {
    const entry = byDay.get(d);
    const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({
      date: iso,
      moodLevel: entry?.level ?? null,
      isToday: entry?.isToday === true,
    });
  }
  // Weeks start on Monday, so the 1st has to sit under its own weekday.
  const blanksBefore = (new Date(year, month, 1).getDay() + 6) % 7;
  const padded: (HeatmapCell | null)[] = [
    ...Array<null>(blanksBefore).fill(null),
    ...cells,
  ];
  const weeks = Math.ceil(padded.length / 7);
  while (padded.length < weeks * 7) padded.push(null);
  return { cells: padded, weeks };
}

function legendColor(
  palette: ReturnType<typeof useTheme>["palette"],
  item: LegendItem,
): string {
  switch (item.hue) {
    case "lavender":
      return item.shade === 500 ? palette.lavender[500] : palette.lavender[300];
    case "warm":
      return palette.warm[200];
    case "sage":
      return palette.sage[300];
    case "peach":
      return palette.peach[300];
    default:
      return palette.warm[200];
  }
}

// ---------------------------------------------------------------------------
// Private subcomponents
// ---------------------------------------------------------------------------

function Legend(): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <GlassCard
      testID="legend-card"
      style={styles.legendCard}
      accessibilityRole="text"
      accessibilityLabel="Mood legend"
    >
      <View style={styles.legendRow}>
        {LEGEND_ITEMS.map((item) => (
          <View
            key={`legend-${item.level}`}
            testID={`legend-item-${item.level}`}
            style={styles.legendItem}
          >
            <View
              style={[styles.legendSwatch, { backgroundColor: legendColor(palette, item) }]}
              pointerEvents="none"
            >
              <MoodFeatures
                level={(item.level + 1) as MoodLevel}
                size={18}
                color={palette.midnight[950]}
              />
            </View>
            <Text
              style={[
                styles.legendLabel,
                { color: palette.warm[200], fontFamily: typography.fontFamily.sans },
              ]}
            >
              {item.label}
            </Text>
          </View>
        ))}
      </View>
    </GlassCard>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MoodCalendarScreen({
  month,
  year,
  entries,
  summaryTitle = "Your month",
  summarySubtitle,
  highlight,
  onBack,
  onPreviousMonth,
  onNextMonth,
  onChangeView,
  onDayPress,
  testID = "mood-calendar-screen",
  style,
}: MoodCalendarScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();

  const { cells, weeks } = useMemo(
    () => buildCells(year, month, entries),
    [year, month, entries],
  );

  const twoColumns = useHasTwoColumns();
  const { width: gridWidth, onLayout } = useMeasuredWidth(
    7 * USUAL_CELL + GRID_MARGINS,
  );
  const cellSize = Math.min(
    LARGEST_CELL,
    Math.max(SMALLEST_CELL, Math.floor((gridWidth - GRID_MARGINS) / 7)),
  );
  const logged = entries.flatMap(({ day, level }) =>
    level === null
      ? []
      : [
          {
            label: new Date(year, month, day).toLocaleDateString([], {
              day: "numeric",
              month: "long",
              weekday: "long",
            }),
            value: LEGEND_ITEMS[level]?.label ?? "",
          },
        ],
  );

  const monthLabel = `${MONTH_NAMES[month]} ${year}`;

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style}
      wide
    >
      <PageHeader
        testID="month-summary"
        title={summaryTitle}
        subtitle={summarySubtitle}
        onBack={onBack}
        action={
          onChangeView ? { label: "Insights", onPress: onChangeView, testID: "change-view-button" } : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.monthNav}>
          <TouchableOpacity
            testID="previous-month-button"
            onPress={onPreviousMonth}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            style={[styles.monthNavButton, { backgroundColor: palette.midnight[700] }]}
          >
            <AppIcon name="chevron-left" size={20} color={palette.warm[100]} />
          </TouchableOpacity>
          <Text
            testID="month-title"
            {...SUBHEADING}
            // Said again when another month is shown.
            accessibilityLiveRegion="polite"
            style={[styles.monthTitle, { color: palette.warm[50], fontFamily: typography.fontFamily.display }]}
          >
            {monthLabel}
          </Text>
          <TouchableOpacity
            testID="next-month-button"
            onPress={onNextMonth}
            disabled={!onNextMonth}
            accessibilityRole="button"
            accessibilityLabel="Next month"
            {...a11yState({ disabled: !onNextMonth }, "button")}
            style={[
              styles.monthNavButton,
              { backgroundColor: palette.midnight[700], opacity: onNextMonth ? 1 : 0.35 },
            ]}
          >
            <AppIcon name="chevron-right" size={20} color={palette.warm[100]} />
          </TouchableOpacity>
        </View>

        <View style={twoColumns && styles.columns}>
        <View onLayout={onLayout} style={twoColumns && styles.gridColumn}>
        {/* Month grid */}
        <GlassCard style={[styles.gridCard, styles.gridInner]}>
            <View pointerEvents="none" style={styles.weekdayRow}>
              {WEEKDAY_LABELS.map((label, idx) => (
                <Text
                  key={`weekday-${idx}`}
                  style={[
                    styles.weekdayText,
                    { width: cellSize + 4 },
                    { color: palette.warm[400], fontFamily: typography.fontFamily.sansMedium },
                  ]}
                >
                  {label}
                </Text>
              ))}
            </View>

            <HeatmapGrid
              testID="month-heatmap"
              cells={cells}
              weeks={weeks}
              cellSize={cellSize}
              showDays
              accessibilityLabel={`${monthLabel} mood heatmap`}
              onCellPress={onDayPress && (({ date }) => onDayPress(date))}
            />
        </GlassCard>
        {logged.length > 0 ? (
          <ChartTable testID="month-table" label={`${monthLabel}, day by day`} rows={logged} />
        ) : null}
        </View>

        <View style={twoColumns && styles.sideColumn}>
        <Legend />

        {/* Summary callout */}
        {highlight ? (
        <GlassCard testID="summary-card" style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <IconTile iconName={highlight.improved ? "trending-up" : "trending-down"} hue="sage" size={40} iconSize={20} />
            <View style={styles.summaryTextCol}>
              <Text
                testID="summary-title-text"
                style={[
                  styles.highlightTitle,
                  { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium },
                ]}
              >
                {highlight.title}
              </Text>
              <Text
                style={[
                  styles.highlightSubtitle,
                  { color: palette.warm[200], fontFamily: typography.fontFamily.sans },
                ]}
              >
                {highlight.subtitle}
              </Text>
            </View>
          </View>
        </GlassCard>
        ) : null}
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
  gridCard: { marginBottom: 16 },
  gridColumn: { flex: 5 },
  gridInner: { alignItems: "center", paddingHorizontal: 8, paddingVertical: 16 },
  highlightSubtitle: { fontSize: 13, lineHeight: 19, marginTop: 2 },
  highlightTitle: { fontSize: 14, lineHeight: 19 },
  legendCard: { marginBottom: 12, padding: 16 },
  legendItem: { alignItems: "center", gap: 6 },
  legendLabel: { fontSize: 13 },
  legendRow: {
    columnGap: 12,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-around",
    rowGap: 8,
  },
  legendSwatch: {
    alignItems: "center",
    borderRadius: shape.mark,
    height: 26,
    justifyContent: "center",
    width: 26,
  },
  monthNav: { alignItems: "center", flexDirection: "row", gap: 8, marginBottom: 12 },
  monthNavButton: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  monthTitle: { flex: 1, fontSize: 22, lineHeight: 29, textAlign: "center" },
  scroll: { paddingBottom: 32, paddingHorizontal: 20 },
  sideColumn: { flex: 3 },
  summaryCard: { marginBottom: 16, padding: 16 },
  summaryRow: { alignItems: "center", flexDirection: "row", gap: 12 },
  summaryTextCol: { flex: 1 },
  weekdayRow: { flexDirection: "row", marginBottom: 8 },
  weekdayText: {
    fontSize: 13,
    letterSpacing: 1.5,
    textAlign: "center",
    textTransform: "uppercase",
  },
});

export default MoodCalendarScreen;
