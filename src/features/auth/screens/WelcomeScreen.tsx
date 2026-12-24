/** The first page: what Solace is, and the two ways in. */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { ScreenContainer } from "@/shared/components/atoms/layout";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { BreathingOrb } from "@/shared/components/primitives";
import { FlowFooter, MainButton } from "@/shared/components/molecules/steps/Steps";
import { CrisisLink } from "@/shared/components/molecules/feedback/CrisisLink";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { useTheme } from "@/shared/theme/useTheme";

export interface WelcomeScreenProps {
  onGetStarted: () => void;
  onSignIn: () => void;
  onCrisisSupport: () => void;
  testID?: string;
}

const TRUST: readonly string[] = [
  "Your diary stays on this device",
  "No ads, no trackers",
  "Crisis support without an account",
] as const;

export function WelcomeScreen({
  onGetStarted,
  onSignIn,
  onCrisisSupport,
  testID = "welcome-screen",
}: WelcomeScreenProps): React.ReactElement {
  const { palette } = useTheme();
  const reducedMotion = useReducedMotion();

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.orb} pointerEvents="none">
            <BreathingOrb testID="breathing-orb" size={160} tint="cool" pulsing={!reducedMotion} />
          </View>
          <Text accessibilityRole="header" style={[styles.headline, { color: palette.warm[50] }]}>
            {"Welcome to "}
            <Text style={styles.headlineItalic}>Solace</Text>
          </Text>
          <Text style={[styles.text, styles.subtitle, { color: palette.warm[200] }]} accessibilityRole="text">
            Your mindful companion for daily mental wellness
          </Text>
          <View style={styles.trust}>
            {TRUST.map((line) => (
              <View key={line} style={styles.trustRow}>
                <AppIcon name="check" size={18} color={palette.sage[300]} />
                <Text style={[styles.text, styles.trustText, { color: palette.warm[100] }]}>{line}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <FlowFooter>
        <MainButton testID="get-started-button" label="Get started" onPress={onGetStarted} />
        <TouchableOpacity
          testID="sign-in-link"
          style={styles.link}
          onPress={onSignIn}
          accessibilityRole="link"
          accessibilityLabel="Already have an account? Sign in"
        >
          <Text style={[styles.text, { color: palette.warm[200] }]}>
            {"Already have an account? "}
            <Text style={{ color: palette.aurora[300] }}>Sign in</Text>
          </Text>
        </TouchableOpacity>
      </FlowFooter>
      <CrisisLink onPress={onCrisisSupport} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headline: {
    fontFamily: "Fraunces_400Regular",
    fontSize: 32,
    lineHeight: 38,
    textAlign: "center",
  },
  headlineItalic: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontStyle: "italic",
  },
  hero: { alignItems: "center", gap: 16 },
  link: { alignItems: "center", justifyContent: "center", minHeight: 44 },
  orb: { alignItems: "center", height: 160, justifyContent: "center", marginBottom: 8 },
  scroll: {
    alignItems: "center",
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  subtitle: { maxWidth: 320, textAlign: "center" },
  text: { fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 23 },
  trust: { gap: 12, marginTop: 8 },
  trustRow: { alignItems: "center", flexDirection: "row", gap: 10 },
  trustText: { flexShrink: 1 },
});

export default WelcomeScreen;
