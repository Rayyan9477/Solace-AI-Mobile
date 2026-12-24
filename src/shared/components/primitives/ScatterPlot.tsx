/**
 * ScatterPlot — how one thing goes with another, one dot per day.
 *
 * @description Fills the width it gets. Dots take the colour of their mood,
 *   which the height tells as well. Pointing anywhere picks the closest dot
 *   and says what it stands for.
 */
import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Line } from "react-native-svg";

import { useTheme } from "@/shared/theme/useTheme";

import { useChartPointer, useMeasuredWidth } from "./useChart";

export interface ScatterPoint {
  x: number; // 0-1 normalized
  y: number; // 0-1 normalized
  moodLevel: 0 | 1 | 2 | 3 | 4; // 0=Struggling, 4=Overjoyed
  /** What the dot stands for, e.g. "Dec 3: 7h 10m, Content". */
  name?: string;
}

export interface AxisTick {
  /** Where, 0–1. */
  value: number;
  label: string;
}

export interface ScatterPlotProps {
  points: ScatterPoint[];
  /** Fixed width; fills the available one if left out. */
  width?: number;
  height: number;
  trendLine?: { from: ScatterPoint; to: ScatterPoint } | null;
  xTicks?: readonly AxisTick[];
  yTicks?: readonly AxisTick[];
  xAxisLabel?: string;
  yAxisLabel?: string;
  /** Below the chart, until a dot is pointed at. */
  caption?: string;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const DOT = 5;
/** Keeps dots at either end off the axes. */
const INSET = 12;
const TICK_GUTTER = 72;

export function ScatterPlot({
  points,
  width: fixedWidth,
  height,
  trendLine,
  xTicks = [],
  yTicks = [],
  xAxisLabel,
  yAxisLabel,
  caption,
  accessibilityLabel,
  style,
  testID,
}: ScatterPlotProps): React.ReactElement {
  const { palette } = useTheme();
  const { width: measured, onLayout } = useMeasuredWidth(280);
  const [pointedAt, setPointedAt] = React.useState<number | null>(null);

  const width = fixedWidth ?? measured;
  const left = yTicks.length > 0 ? TICK_GUTTER : 8;
  const top = yAxisLabel ? 20 : 0;
  const bottom = height - 8 - (xTicks.length > 0 ? 16 : 0) - (xAxisLabel ? 16 : 0);
  const xOf = (x: number): number => left + INSET + x * (width - left - INSET * 2);
  const yOf = (y: number): number => bottom - INSET - y * (bottom - top - INSET * 2);

  const colors = moodColors(palette);
  const canPoint = points.some(({ name }) => name);
  const pointer = useChartPointer(
    (x, y) => {
      const distances = points.map((point) => Math.hypot(xOf(point.x) - x, yOf(point.y) - y));
      const closest = distances.indexOf(Math.min(...distances));
      setPointedAt(closest >= 0 ? closest : null);
    },
    () => setPointedAt(null),
  );
  const pointed = pointedAt === null ? undefined : points[pointedAt];
  const text = [styles.label, { color: palette.warm[400] }];

  return (
    <View onLayout={onLayout} style={[fixedWidth ? { width } : styles.fill, style]}>
      <View
        testID={testID}
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        style={{ height, width }}
        {...(canPoint ? pointer : {})}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={width} height={height}>
            {yTicks.map((tick) => (
              <Line
                key={`y-${tick.label}`}
                x1={left}
                x2={width}
                y1={yOf(tick.value)}
                y2={yOf(tick.value)}
                stroke={palette.midnight[600]}
                strokeWidth={1}
              />
            ))}
            <Line
              x1={left}
              x2={width}
              y1={bottom}
              y2={bottom}
              stroke={palette.warm[500]}
              strokeWidth={1}
            />
            {trendLine ? (
              <Line
                x1={xOf(trendLine.from.x)}
                y1={yOf(trendLine.from.y)}
                x2={xOf(trendLine.to.x)}
                y2={yOf(trendLine.to.y)}
                stroke={palette.warm[200]}
                strokeWidth={1.5}
                strokeDasharray="6,4"
              />
            ) : null}
            {points.map((point, index) => (
              <Circle
                key={index}
                cx={xOf(point.x)}
                cy={yOf(point.y)}
                r={DOT}
                fill={colors[point.moodLevel]}
                stroke={palette.midnight[800]}
                strokeWidth={2}
              />
            ))}
            {pointed ? (
              // Drawn last, so that no neighbour covers it.
              <Circle
                cx={xOf(pointed.x)}
                cy={yOf(pointed.y)}
                r={DOT + 2}
                fill={colors[pointed.moodLevel]}
                stroke={palette.warm[50]}
                strokeWidth={2}
              />
            ) : null}
          </Svg>
          {yAxisLabel ? <Text style={[text, styles.yLabel]}>{yAxisLabel}</Text> : null}
          {yTicks.map((tick) => (
            <Text
              key={tick.label}
              numberOfLines={1}
              style={[text, styles.yTick, { top: yOf(tick.value) - 8 }]}
            >
              {tick.label}
            </Text>
          ))}
          {xTicks.map((tick) => (
            <Text
              key={tick.label}
              style={[text, styles.xTick, { left: xOf(tick.value) - 20, top: bottom + 4 }]}
            >
              {tick.label}
            </Text>
          ))}
          {xAxisLabel ? <Text style={[text, styles.xLabel]}>{xAxisLabel}</Text> : null}
        </View>
      </View>
      {canPoint ? (
        <Text
          testID={testID && `${testID}-readout`}
          style={[styles.readout, { color: palette.warm[200] }]}
        >
          {pointed?.name ?? caption ?? " "}
        </Text>
      ) : null}
    </View>
  );
}

/** The same colours as the calendar, Struggling to Overjoyed. */
function moodColors(p: any): [string, string, string, string, string] {
  return [p.lavender[500], p.lavender[300], p.warm[200], p.sage[300], p.peach[300]];
}

const styles = StyleSheet.create({
  fill: { alignSelf: "stretch" },
  label: { fontFamily: "Inter_500Medium", fontSize: 13, lineHeight: 18 },
  readout: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    lineHeight: 19,
    marginTop: 8,
    minHeight: 18,
  },
  xLabel: { bottom: 0, position: "absolute", right: 0 },
  xTick: { position: "absolute", textAlign: "center", width: 40 },
  yLabel: { left: 0, position: "absolute", top: 0 },
  yTick: { left: 0, position: "absolute", width: TICK_GUTTER - 8 },
});
