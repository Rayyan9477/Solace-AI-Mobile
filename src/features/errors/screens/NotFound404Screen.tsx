/** An address that leads nowhere: one sentence, one button home, and help. */
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { Button } from "@/shared/components/atoms/buttons/Button";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { BreathingOrb } from "@/shared/components/primitives";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";

export interface NotFound404ScreenProps {
  onBack: () => void;
  onBackHome: () => void;
  onCrisisSupport?: () => void;
  testID?: string;
}

export function NotFound404Screen({
  onBack,
  onBackHome,
  onCrisisSupport,
  testID = "not-found-404-screen",
}: NotFound404ScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const reducedMotion = useReducedMotion();

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]}>
      <PageHeader onBack={onBack} leaveTestID="not-found-back-button" hideHelp />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View accessibilityElementsHidden aria-hidden importantForAccessibility="no-hide-descendants">
          <BreathingOrb testID="not-found-orb" size={120} tint="cool" pulsing={!reducedMotion} />
        </View>
        <Text
          testID="not-found-headline"
          accessibilityRole="header"
          style={[styles.headline, { color: palette.warm[50], fontFamily: typography.fontFamily.display }]}
        >
          This page isn't here.
        </Text>
        <Text style={[styles.text, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
          The address may be mistyped, or the page has moved.
        </Text>
        <View style={styles.actions}>
          <Button
            testID="not-found-home-button"
            label="Back home"
            variant="primary"
            fullWidth
            onPress={onBackHome}
            accessibilityLabel="Back home"
            leftIcon={<AppIcon name="home" size={18} color={palette.midnight[950]} />}
          />
          {onCrisisSupport ? (
            <Button
              testID="crisis-support-link"
              label="Need help now? Crisis support"
              variant="ghost"
              fullWidth
              onPress={onCrisisSupport}
            />
          ) : null}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  actions: { alignSelf: "stretch", gap: 8, marginTop: 12 },
  headline: { fontSize: 32, lineHeight: 38, textAlign: "center" },
  scroll: {
    alignItems: "center",
    alignSelf: "center",
    flexGrow: 1,
    gap: 12,
    justifyContent: "center",
    maxWidth: 400,
    padding: 20,
    width: "100%",
  },
  text: { fontSize: 16, lineHeight: 23, textAlign: "center" },
});

export default NotFound404Screen;
