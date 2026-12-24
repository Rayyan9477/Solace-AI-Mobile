/**
 * BarChart — one value per day.
 *
 * @description Fills the width it gets. With room to spare every bar carries
 *   its value; with many bars there is a scale at the side instead, and
 *   pointing at a bar tells its value below the chart.
 *
 * @example
 *   <BarChart
 *     bars={[{ label: "T", name: "Tuesday", value: 0.8, valueLabel: "4" }]}
 *     height={140}
 *     accessibilityLabel="Mood for the past 7 days, out of 5"
 *   />
 */
import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Line } from "react-native-svg";

import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { useTheme } from "@/shared/theme/useTheme";

import { useChartPointer, useMeasuredWidth } from "./useChart";

export interface BarChartBar {
  /** Below the bar, e.g. "T". Left out where there is no room. */
  label: string;
  /** Height, 0–1. */
  value: number;
  /** Today. */
  highlighted?: boolean;
  /** In full, e.g. "Tuesday". */
  name?: string;
  /** The value in words, e.g. "4.5" or "7h 10m". Without one: nothing logged. */
  valueLabel?: string;
  /** Shorter, for on the chart, e.g. "7.2". */
  shortLabel?: string;
}

export interface BarChartMark {
  /** Where, 0–1. */
  value: number;
  label: string;
}

export interface BarChartProps {
  bars: BarChartBar[];
  /** Fixed width; fills the available one if left out. */
  width?: number;
  height: number;
  variant?: "sage" | "lavender" | "peach";
  /** The scale, shown when there are too many bars to label each. */
  ticks?: readonly BarChartMark[];
  /** A dashed line to compare with, such as a goal. */
  reference?: BarChartMark;
  /** Below a chart with many bars, until one is pointed at. */
  caption?: string;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const MAX_BAR = 24;
/** Narrowest bar slot that still has room for its value above it. */
const SLOT_WITH_VALUE = 30;
/** Shortest bar that has room for its value inside. */
const HEIGHT_WITH_VALUE = 22;
const TOP = 20;
const BOTTOM = 20;
const TICK_GUTTER = 30;
const REFERENCE_GUTTER = 52;
const LETTER_WIDTH = 7;
/** Up to this many, a screen reader is told every single value. */
const MAX_SPOKEN = 14;

export function BarChart({
  bars,
  width: fixedWidth,
  height,
  variant = "sage",
  ticks = [],
  reference,
  caption,
  accessibilityLabel,
  style,
  testID,
}: BarChartProps): React.ReactElement {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  const { width: measured, onLayout } = useMeasuredWidth(280);
  const [pointedAt, setPointedAt] = React.useState<number | null>(null);

  const width = fixedWidth ?? measured;
  const count = Math.max(1, bars.length);
  const right = reference ? REFERENCE_GUTTER : 0;
  const hasValues = (width - right) / count >= SLOT_WITH_VALUE;
  const shownTicks = hasValues ? [] : ticks;
  const left = shownTicks.length > 0 ? TICK_GUTTER : 0;
  const slot = (width - left - right) / count;
  const barWidth = hasValues ? MAX_BAR : Math.min(MAX_BAR, Math.max(2, slot * 0.7));
  // Above the bars a value could end up on the dashed line.
  const isInside = (value: number): boolean =>
    reference !== undefined && clamp(value) * plotHeight >= HEIGHT_WITH_VALUE;
  const plotHeight = height - TOP - BOTTOM;
  const yOf = (value: number): number => TOP + plotHeight * (1 - clamp(value));

  const longest = Math.max(1, ...bars.map(({ label }) => label.length));
  // Every label if they fit, otherwise every second, third… back from today.
  const labelEvery = Math.max(1, Math.ceil((longest * LETTER_WIDTH + 8) / slot));

  const pointer = useChartPointer(
    (x) => {
      const index = Math.floor((x - left) / slot);
      setPointedAt(index >= 0 && index < bars.length ? index : null);
    },
    () => setPointedAt(null),
  );
  const pointed = pointedAt === null ? undefined : bars[pointedAt];
  const canPoint = !hasValues && bars.some(({ name }) => name);
  const color = BAR_COLOR[variant](palette);

  return (
    <View onLayout={onLayout} style={[fixedWidth ? { width } : styles.fill, style]}>
      <View
        testID={testID}
        accessibilityRole="image"
        accessibilityLabel={describe(accessibilityLabel, bars)}
        style={{ height, width }}
        {...(canPoint ? pointer : {})}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {shownTicks.map((tick) => (
            <View key={tick.label} style={[styles.tick, { top: yOf(tick.value) - 8 }]}>
              <Text style={[styles.label, styles.tickLabel, { color: palette.warm[400] }]}>
                {tick.label}
              </Text>
              <View style={[styles.gridline, { backgroundColor: palette.midnight[600] }]} />
            </View>
          ))}
          {bars.map((bar, index) => (
            <React.Fragment key={index}>
              <Bar
                left={left + slot * index + (slot - barWidth) / 2}
                width={barWidth}
                height={clamp(bar.value) * plotHeight}
                color={color}
                isFaded={pointed !== undefined && pointed !== bar}
                reduced={reduced}
              />
              {hasValues && bar.valueLabel ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.label,
                    styles.placed,
                    {
                      color: isInside(bar.value) ? palette.midnight[950] : palette.warm[100],
                      left: left + slot * index,
                      top: isInside(bar.value) ? height - BOTTOM - 19 : yOf(bar.value) - 17,
                      width: slot,
                    },
                  ]}
                >
                  {bar.shortLabel ?? bar.valueLabel}
                </Text>
              ) : null}
              {(bars.length - 1 - index) % labelEvery === 0 ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.label,
                    styles.placed,
                    bar.highlighted && styles.today,
                    {
                      color: bar.highlighted ? palette.warm[50] : palette.warm[400],
                      // Wider than its bar, but never past the edge.
                      left: Math.min(
                        left + slot * (index + 0.5 - labelEvery / 2),
                        width - slot * labelEvery,
                      ),
                      top: height - 15,
                      width: slot * labelEvery,
                    },
                  ]}
                >
                  {bar.label}
                </Text>
              ) : null}
            </React.Fragment>
          ))}
          {reference ? (
            <>
              <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
                <Line
                  x1={left}
                  x2={width - right + 4}
                  y1={yOf(reference.value)}
                  y2={yOf(reference.value)}
                  stroke={palette.warm[200]}
                  strokeWidth={1.5}
                  strokeDasharray="6,4"
                />
              </Svg>
              <Text
                style={[
                  styles.label,
                  styles.reference,
                  {
                    color: palette.warm[200],
                    top: yOf(reference.value) - 8,
                    width: REFERENCE_GUTTER - 8,
                  },
                ]}
              >
                {reference.label}
              </Text>
            </>
          ) : null}
        </View>
      </View>
      {canPoint ? (
        <Text testID={testID && `${testID}-readout`} style={[styles.readout, { color: palette.warm[200] }]}>
          {pointed ? `${pointed.name ?? pointed.label}: ${spoken(pointed)}` : (caption ?? " ")}
        </Text>
      ) : null}
    </View>
  );
}

const clamp = (value: number): number => Math.max(0, Math.min(1, value));

const spoken = (bar: BarChartBar): string => bar.valueLabel ?? "nothing logged";

function describe(label: string, bars: readonly BarChartBar[]): string {
  if (bars.length > MAX_SPOKEN || !bars.some(({ valueLabel }) => valueLabel)) return label;
  const values = bars.map((bar) => `${bar.name ?? bar.label} ${spoken(bar)}`);
  return `${label}: ${values.join(", ")}`;
}

function Bar({
  left,
  width,
  height,
  color,
  isFaded,
  reduced,
}: {
  left: number;
  width: number;
  height: number;
  color: string;
  isFaded: boolean;
  reduced: boolean;
}): React.ReactElement {
  const grown = useSharedValue(0);
  React.useEffect(() => {
    grown.value = withTiming(height, { duration: reduced ? 0 : 600 });
  }, [grown, height, reduced]);
  const grownStyle = useAnimatedStyle(() => ({ height: grown.value }));
  const radius = Math.min(4, width / 2);
  return (
    <Animated.View
      style={[
        styles.bar,
        {
          backgroundColor: color,
          // Unseen, except where a high-contrast mode drops the colour above.
          borderColor: "transparent",
          borderWidth: height > 0 ? 1 : 0,
          borderTopLeftRadius: radius,
          borderTopRightRadius: radius,
          left,
          opacity: isFaded ? 0.4 : 1,
          width,
        },
        grownStyle,
      ]}
    />
  );
}

const BAR_COLOR: Readonly<
  Record<NonNullable<BarChartProps["variant"]>, (palette: any) => string>
> = {
  lavender: (palette) => palette.lavender[300],
  peach: (palette) => palette.peach[300],
  sage: (palette) => palette.sage[300],
};

const styles = StyleSheet.create({
  bar: { bottom: BOTTOM, position: "absolute" },
  fill: { alignSelf: "stretch" },
  gridline: { flex: 1, height: 1 },
  label: { fontFamily: "Inter_500Medium", fontSize: 11, lineHeight: 15 },
  placed: { position: "absolute", textAlign: "center" },
  readout: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
    minHeight: 18,
  },
  reference: { position: "absolute", right: 0 },
  tick: {
    alignItems: "center",
    flexDirection: "row",
    height: 16,
    left: 0,
    position: "absolute",
    right: 0,
  },
  tickLabel: { width: TICK_GUTTER },
  today: { fontFamily: "Inter_600SemiBold" },
});
