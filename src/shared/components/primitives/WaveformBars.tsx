/**
 * WaveformBars — animated voice waveform (prototype v4.2).
 *
 * 34 vertical bars that animate independently to simulate a live voice
 * waveform. Each bar oscillates between 20% and 100% of the canvas height
 * with a per-bar phase stagger (25 ms apart) so the row shimmers rather
 * than bouncing in unison.
 *
 * Bar fill is a vertical LinearGradient: sage[300] → aurora[300] → lavender[300].
 *
 * Respects `useReducedMotion()` — bars are clamped to 50% height with no
 * animation when motion is reduced. When `active=false` bars sit at 30%
 * height with no animation (idle / silence state).
 *
 * @example
 *   <WaveformBars width={320} height={64} />
 *   <WaveformBars width={320} height={64} active={false} />
 */

import React from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { useLoop } from "@/shared/motion";
import { useTheme } from "@/shared/theme/useTheme";

export interface WaveformBarsProps {
  /** Number of bars. Default 34. */
  count?: number;
  /** Total canvas width in dp. */
  width: number;
  /** Total canvas height in dp (= max bar height). */
  height: number;
  /** When false bars sit at 30% height with no animation. Default true. */
  active?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const GAP = 2;
const OSCILLATION_MIN = 0.2;
const OSCILLATION_MAX = 1.0;
const IDLE_RATIO = 0.3;
const REDUCED_RATIO = 0.5;
const PERIOD_MS = 700;
const SWING = Easing.inOut(Easing.ease);

/** Single animated bar — rendered as a separate component to own its own loop. */
function Bar({
  barWidth,
  maxHeight,
  colors,
  phaseIndex,
  testID,
}: {
  barWidth: number;
  maxHeight: number;
  colors: [string, string, string];
  phaseIndex: number;
  testID?: string;
}) {
  const heightRatio = useLoop(true, {
    from: OSCILLATION_MIN,
    to: OSCILLATION_MAX,
    duration: PERIOD_MS / 2,
    easing: SWING,
    andBack: true,
    delay: phaseIndex * 25,
  });
  const height = heightRatio.interpolate({ inputRange: [0, 1], outputRange: [0, maxHeight] });

  return (
    <Animated.View
      testID={testID}
      style={[
        {
          width: barWidth,
          borderRadius: 1,
          overflow: "hidden",
          alignSelf: "flex-end",
        },
        { height },
      ]}
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

export function WaveformBars({
  count = 34,
  width,
  height,
  active = true,
  accessibilityLabel,
  style,
  testID,
}: WaveformBarsProps): React.ReactElement {
  const { palette } = useTheme();
  const reduced = useReducedMotion();

  // Animate only when active and reduced motion is not requested
  const shouldAnimate = active && !reduced;

  // When inactive, use idle ratio; when reduced motion, use reduced ratio
  const staticRatio = !active ? IDLE_RATIO : REDUCED_RATIO;

  const barWidth = Math.max(1, (width - (count - 1) * GAP) / count);

  const gradientColors: [string, string, string] = [
    palette.sage[300],
    palette.aurora[300],
    palette.lavender[300],
  ];

  const isAnnounced = !!accessibilityLabel;

  return (
    <View
      testID={testID}
      accessibilityRole={isAnnounced ? "image" : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!isAnnounced} aria-hidden={!isAnnounced}
      importantForAccessibility={isAnnounced ? "yes" : "no"}
      style={[
        {
          width,
          height,
          flexDirection: "row",
          alignItems: "flex-end",
          gap: GAP,
        },
        style,
      ]}
    >
      {Array.from({ length: count }, (_, i) =>
        shouldAnimate ? (
          <Bar
            key={i}
            testID={`bar-${i}`}
            barWidth={barWidth}
            maxHeight={height}
            colors={gradientColors}
            phaseIndex={i}
          />
        ) : (
          <View
            key={i}
            testID={`bar-${i}`}
            style={{
              width: barWidth,
              height: staticRatio * height,
              borderRadius: 1,
              overflow: "hidden",
              alignSelf: "flex-end",
            }}
          >
            <LinearGradient
              colors={gradientColors}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ),
      )}
    </View>
  );
}
