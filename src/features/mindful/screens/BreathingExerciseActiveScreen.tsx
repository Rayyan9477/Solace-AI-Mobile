/** Breathing along: one circle, one word, and the seconds that are left. */
import React, { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { nativeDriver } from "@/shared/motion";
import { useIsShortWindow } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { TransportControls } from "@/shared/components/molecules/controls/TransportControls";
import { ConcentricRings } from "@/shared/components/primitives";
import { a11yValue } from "@/shared/utils/a11y";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type BreathingPhase = "inhale" | "hold" | "exhale";

export interface BreathingExerciseActiveScreenProps {
  /** Shown at the top. Default "4-7-8 Breathing". */
  title?: string;
  /** Length of the current phase: the orb grows or shrinks over it. */
  phaseSeconds?: number;
  /** Total cycles in the session. Default 8. */
  cycleCount?: number;
  /** Current cycle index (1-based). Default 1. */
  currentCycle?: number;
  /** Active phase label. Default "inhale". */
  currentPhase?: BreathingPhase;
  /** Seconds remaining for the current phase. Default 4. */
  secondsRemaining?: number;
  /** Whether playback is paused. Default false. */
  isPaused?: boolean;
  onClose: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onToggleSound?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** How small the orb gets after breathing out. */
const ORB_SMALL = 0.72;

const BREATH = Easing.inOut(Easing.ease);

const PHASE_LABEL: Record<BreathingPhase, string> = {
  inhale: "Breathe in",
  hold: "Hold",
  exhale: "Breathe out",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function BreathingExerciseActiveScreen({
  title = "4-7-8 Breathing",
  phaseSeconds = 4,
  cycleCount = 8,
  currentCycle = 1,
  currentPhase = "inhale",
  secondsRemaining = 4,
  isPaused = false,
  onClose,
  onTogglePause,
  onRestart,
  onSettings,
  onToggleSound,
  testID = "breathing-exercise-active-screen",
  style,
}: BreathingExerciseActiveScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const reducedMotion = useReducedMotion();
  const { height, width } = useWindowDimensions();
  const isShort = useIsShortWindow();
  // What is left between the title and the buttons. Zoomed far in there is little
  // of either: the circle must not cover the rest.
  const isTiny = isShort && width < 480;
  const shortSize = isTiny ? 96 : 160;
  const ringSize = isShort ? shortSize : height < 700 ? 216 : 288;
  const orbSize = Math.round(ringSize * 0.62);

  const [orbScale] = useState(() => new Animated.Value(ORB_SMALL));

  // The orb breathes with the person: out to full on the way in, still while
  // holding, small again on the way out. Each phase starts its own movement,
  // so the orb cannot drift away from the words.
  useEffect(() => {
    if (reducedMotion) {
      orbScale.setValue(1);
      return;
    }
    if (isPaused) {
      orbScale.stopAnimation();
      return;
    }
    if (currentPhase === "hold") return;
    Animated.timing(orbScale, {
      toValue: currentPhase === "inhale" ? 1 : ORB_SMALL,
      duration: phaseSeconds * 1000,
      easing: BREATH,
      isInteraction: false,
      useNativeDriver: nativeDriver,
    }).start();
  }, [currentCycle, currentPhase, isPaused, orbScale, phaseSeconds, reducedMotion]);

  const phaseLabel = PHASE_LABEL[currentPhase];

  const cyclePips = useMemo(
    () => Array.from({ length: cycleCount }, (_, i) => i < currentCycle),
    [cycleCount, currentCycle],
  );

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={[styles.container, style]}
    >
      <PageHeader
        title={title}
        subtitle={`Breath ${currentCycle} of ${cycleCount}`}
        onClose={onClose}
        leaveLabel="Close breathing exercise"
        icons={
          onToggleSound
            ? [{ icon: "volume-2", label: "Sound on or off", onPress: onToggleSound, testID: "sound-button" }]
            : []
        }
      />

      <View style={[styles.center, isShort && styles.sideways]}>
        {/* The one thing to hear while breathing with closed eyes. */}
        <Text testID="spoken-phase" accessibilityLiveRegion="assertive" style={styles.onlyHeard}>
          {phaseLabel}
        </Text>
        <View testID="breathing-circle" aria-hidden>
          <ConcentricRings size={ringSize} rings={3} tint="sage">
            <Animated.View
              testID="breathing-orb"
              style={[
                styles.orb,
                { borderRadius: orbSize / 2, height: orbSize, transform: [{ scale: orbScale }], width: orbSize },
              ]}
            >
              <LinearGradient
                colors={[palette.sage[300], palette.aurora[300]]}
                start={{ x: 0.2, y: 0.1 }}
                end={{ x: 0.9, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </ConcentricRings>
          <View style={styles.inCircle} pointerEvents="none">
            <Text
              testID="seconds-counter"
              accessibilityLabel={`${secondsRemaining} seconds`}
              style={[
                styles.seconds,
                isTiny && styles.tinySeconds,
                { color: palette.midnight[950], fontFamily: typography.fontFamily.display },
              ]}
            >
              {String(Math.max(0, Math.floor(secondsRemaining)))}
            </Text>
          </View>
        </View>

        <View style={styles.words}>
          <Text
            testID="instruction-text"
            aria-hidden
            style={[
              styles.phase,
              isTiny && styles.tinyPhase,
              { color: palette.warm[50], fontFamily: typography.fontFamily.display },
            ]}
          >
            {phaseLabel}
          </Text>
          <View
            testID="cycle-progress"
            accessibilityRole="progressbar"
            accessibilityLabel="Breaths"
            {...a11yValue({ min: 0, max: cycleCount, now: currentCycle })}
            style={styles.pipsRow}
          >
            {cyclePips.map((on, i) => (
              <View
                key={i}
                style={[styles.pip, { backgroundColor: on ? palette.sage[300] : palette.midnight[600] }]}
              />
            ))}
          </View>
        </View>
      </View>

      <TransportControls
        isPlaying={!isPaused}
        onPlayPause={onTogglePause}
        playTestID="play-pause-button"
        playLabel="Resume"
        playName={isPaused ? "Resume breathing exercise" : "Pause breathing exercise"}
        left={{ icon: "rotate-ccw", label: "Start over", onPress: onRestart, testID: "restart-button" }}
        right={{ icon: "settings-2", label: "Pattern", onPress: onSettings, testID: "settings-button" }}
        isShort={isShort}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", flex: 1, gap: 28, justifyContent: "center", paddingHorizontal: 20 },
  container: { flex: 1, overflow: "hidden" },
  inCircle: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center" },
  onlyHeard: { height: 1, opacity: 0, overflow: "hidden", position: "absolute", width: 1 },
  orb: { overflow: "hidden" },
  phase: { fontSize: 36, lineHeight: 44, textAlign: "center" },
  pip: { borderRadius: shape.pill, height: 8, width: 8 },
  pipsRow: { flexDirection: "row", gap: 8, justifyContent: "center" },
  seconds: { fontSize: 56, lineHeight: 64 },
  sideways: { flexDirection: "row" },
  tinyPhase: { fontSize: 22, lineHeight: 28 },
  tinySeconds: { fontSize: 28, lineHeight: 34 },
  words: { gap: 16 },
});

export default BreathingExerciseActiveScreen;
