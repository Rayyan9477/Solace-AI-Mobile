/**
 * A page with nothing on it yet, or with what was asked for gone: a sentence,
 * a few ways to start, and one button.
 */
import React, { useMemo } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { Button } from "@/shared/components/atoms/buttons/Button";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  BreathingOrb,
  GlassCard,
  IconTile,
} from "@/shared/components/primitives";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";

// ─── Public API ──────────────────────────────────────────────────────────────

export interface EmptyStateHeadline {
  first: string;
  second: string;
}

export interface EmptyStateScreenProps {
  /** The name of the page, e.g. "Journal". */
  headerTitle?: string;
  /** Two lines, as one string with `\n` or as `{ first, second }`. */
  headline?: string | EmptyStateHeadline;
  /** A sentence below it. */
  subtitle?: string;
  /**
   * Optional list of suggested prompts. When provided, each renders as a
   * tappable GlassCard row → `onPromptPress(prompt)`.
   */
  prompts?: readonly string[];
  /** The button. Default "Write freely". */
  ctaLabel?: string;
  ctaIcon?: string;
  /** In place of the breathing orb. */
  illustration?: React.ReactNode;
  onPromptPress?: (_prompt: string) => void;
  onCta: () => void;
  onBack?: () => void;
  /** Not shown: the title bar has "Help" of its own. */
  headerAction?: React.ReactNode;
  testID?: string;
}

// ─── Defaults ────────────────────────────────────────────────────────────────

export const DEFAULT_PROMPTS: readonly string[] = [
  "How are you feeling right now?",
  "What's one small win from today?",
  "What's weighing on your mind?",
] as const;

const DEFAULT_HEADLINE: EmptyStateHeadline = {
  first: "Your story",
  second: "begins here.",
};

const DEFAULT_SUBTITLE =
  "No need for perfect words. Write one sentence — we'll take it from there.";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const normaliseHeadline = (
  raw: string | EmptyStateHeadline | undefined,
): EmptyStateHeadline => {
  if (!raw) return DEFAULT_HEADLINE;
  if (typeof raw === "string") {
    const [first, ...rest] = raw.split("\n");
    return {
      first: first ?? DEFAULT_HEADLINE.first,
      second: rest.join("\n") || DEFAULT_HEADLINE.second,
    };
  }
  return raw;
};

// ─── Component ───────────────────────────────────────────────────────────────

export function EmptyStateScreen({
  headerTitle,
  headline,
  subtitle = DEFAULT_SUBTITLE,
  prompts = DEFAULT_PROMPTS,
  ctaLabel = "Write freely",
  ctaIcon = "pen-line",
  illustration,
  onPromptPress,
  onCta,
  onBack,
  testID = "empty-state-screen",
}: EmptyStateScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const reducedMotion = useReducedMotion();

  const resolvedHeadline = useMemo(
    () => normaliseHeadline(headline),
    [headline],
  );

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={styles.screen}
    >
      <PageHeader title={headerTitle} onBack={onBack} leaveTestID="empty-back-button" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View
          accessibilityElementsHidden aria-hidden
          importantForAccessibility="no-hide-descendants"
          testID="empty-illustration-wrap"
        >
          {illustration ?? (
            <BreathingOrb testID="empty-default-orb" size={120} tint="cool" pulsing={!reducedMotion} />
          )}
        </View>

        <Text
          testID="empty-headline"
          accessibilityRole="header"
          style={[styles.headline, { color: palette.warm[50], fontFamily: typography.fontFamily.display }]}
        >
          {`${resolvedHeadline.first} ${resolvedHeadline.second}`}
        </Text>

        <Text testID="empty-subtitle" style={[styles.subtitle, { color: palette.warm[200] }]}>
          {subtitle}
        </Text>

        {/* Prompts */}
        {prompts && prompts.length > 0 ? (
          <View
            style={styles.promptList}
            testID="empty-prompts"
          >
            {prompts.map((prompt, index) => (
              <TouchableOpacity
                key={prompt}
                testID={`empty-prompt-${index}`}
                onPress={() => onPromptPress?.(prompt)}
                accessibilityRole="button"
                accessibilityLabel={prompt}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                style={styles.promptTouch}
              >
                <GlassCard style={styles.promptCard}>
                  <View style={styles.promptRow}>
                    <IconTile
                      iconName="pen-line"
                      hue="sage"
                      size={28}
                      iconSize={14}
                    />
                    <Text
                      style={[
                        styles.promptText,
                        { color: palette.warm[100] },
                      ]}
                    >
                      {prompt}
                    </Text>
                    <AppIcon
                      name="chevron-right"
                      size={14}
                      color={palette.warm[500]}
                    />
                  </View>
                </GlassCard>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {/* Primary CTA */}
        <Button
          testID="empty-cta-button"
          label={ctaLabel}
          variant="primary"
          fullWidth
          onPress={onCta}
          accessibilityLabel={ctaLabel}
          leftIcon={<AppIcon name={ctaIcon} size={18} color={palette.midnight[950]} />}
        />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headline: { fontSize: 26, lineHeight: 32, textAlign: "center" },
  promptCard: { paddingHorizontal: 16, paddingVertical: 12 },
  promptList: { alignSelf: "stretch", gap: 12 },
  promptRow: { alignItems: "center", flexDirection: "row", gap: 12, minHeight: 44 },
  promptText: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 23 },
  promptTouch: { minHeight: 52 },
  screen: { flex: 1 },
  scroll: {
    alignItems: "center",
    alignSelf: "center",
    flexGrow: 1,
    gap: 12,
    justifyContent: "center",
    maxWidth: 480,
    padding: 20,
    width: "100%",
  },
  subtitle: { fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 23, textAlign: "center" },
});

export default EmptyStateScreen;
