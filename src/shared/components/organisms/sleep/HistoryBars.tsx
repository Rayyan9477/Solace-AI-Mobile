/** Hours slept, one bar per night, against a goal. */
import React from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import { BarChart } from "@/shared/components/primitives";

export interface SleepHistoryDay {
  /** Below the bar, e.g. "M" or "Dec 3". */
  label: string;
  /** In full, e.g. "Monday". */
  name?: string;
  /** 0 when nothing was logged. */
  hours: number;
  isToday?: boolean;
}

export interface HistoryBarsProps {
  days: readonly SleepHistoryDay[];
  /** Default 8. */
  goalHours?: number;
  /** Default 140. */
  height?: number;
  /** Below a chart with many bars, until one is pointed at. */
  caption?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** Even a week of short nights should not look like long ones. */
const LEAST_CEILING = 10;
const TICK_HOURS = 4;

export function HistoryBars({
  days,
  goalHours = 8,
  height = 140,
  caption,
  testID,
  style,
}: HistoryBarsProps): React.ReactElement {
  const ceiling = Math.max(LEAST_CEILING, ...days.map(({ hours }) => Math.ceil(hours)));
  const ticks = Array.from({ length: Math.floor(ceiling / TICK_HOURS) + 1 }, (_, index) => ({
    label: `${index * TICK_HOURS}h`,
    value: (index * TICK_HOURS) / ceiling,
  }));

  return (
    <View testID={testID} style={style}>
      <BarChart
        testID={testID && `${testID}-chart`}
        bars={days.map((day) => ({
          highlighted: day.isToday,
          label: day.label,
          name: day.name,
          shortLabel: day.hours.toFixed(1),
          value: day.hours / ceiling,
          valueLabel: day.hours > 0 ? `${day.hours.toFixed(1)}h` : undefined,
        }))}
        height={height}
        variant="lavender"
        ticks={ticks}
        reference={{ label: `Goal: ${goalHours}h`, value: goalHours / ceiling }}
        caption={caption}
        accessibilityLabel={`Sleep history for the last ${days.length} days, goal ${goalHours} hours`}
      />
    </View>
  );
}
