/** The first moment: the name, and a circle that breathes. Goes on by itself. */
import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";

import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { useGlide } from "@/shared/motion";
import { useTheme } from "@/shared/theme/useTheme";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { BreathingOrb, ConcentricRings } from "@/shared/components/primitives";

// ─── Public API ──────────────────────────────────────────────────────────────

export interface SplashScreenProps {
  /** Auto-complete delay in ms. Defaults to 2000. */
  delay?: number;
  /** Called when delay elapses */
  onComplete: () => void;
  testID?: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function SplashScreen({
  delay = 2000,
  onComplete,
  testID = "splash-screen",
}: SplashScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const reduced = useReducedMotion();

  // Fade-up entrance for the wordmark cluster
  const entrance = useGlide(1, {
    from: reduced ? 1 : 0,
    duration: reduced ? 0 : 700,
    native: true,
  });

  // Guard: onComplete called exactly once
  const called = useRef(false);
  useEffect(() => {
    const id = setTimeout(() => {
      if (!called.current) {
        called.current = true;
        onComplete();
      }
    }, delay);
    return () => clearTimeout(id);
  }, [delay, onComplete]);

  const wordmarkStyle = {
    opacity: entrance,
    transform: [
      { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
    ],
  };

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={styles.container}
    >
      {/* Rings + orb hero */}
      <View style={styles.ringsWrapper} testID="concentric-rings-wrapper">
        <ConcentricRings
          size={260}
          rings={5}
          tint="aurora"
        >
          <BreathingOrb
            testID="breathing-orb"
            size={100}
            tint="cool"
            pulsing={!reduced}
          />
        </ConcentricRings>
      </View>

      {/* Floating wordmark cluster */}
      <Animated.View style={[styles.wordmarkCluster, wordmarkStyle]}>
        <Text
          testID="wordmark-text"
          accessibilityRole="header"
          accessibilityLabel="Solace AI"
          style={[styles.wordmark, { color: palette.warm[50] }]}
        >
          Solace AI
        </Text>

        <Text style={[styles.tagline, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
          Mental health companion
        </Text>
      </Animated.View>
    </ScreenContainer>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  ringsWrapper: {
    alignItems: "center",
    justifyContent: "center",
  },
  tagline: { fontSize: 18, lineHeight: 26, marginTop: 8, textAlign: "center" },
  wordmark: {
    fontFamily: "Fraunces_400Regular",
    fontSize: 48,
    letterSpacing: -1,
    lineHeight: 58,
    textAlign: "center",
  },
  wordmarkCluster: {
    alignItems: "center",
    marginTop: 32,
  },
});

export default SplashScreen;
