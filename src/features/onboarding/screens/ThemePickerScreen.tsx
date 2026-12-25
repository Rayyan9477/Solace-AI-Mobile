/** Five sets of colors, each shown as a small page. */

import React, { useCallback } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { FlowFooter, MainButton, StepProgress } from "@/shared/components/molecules/steps/Steps";
import { PageHeader } from "@/shared/layout/PageHeader";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { presetList } from "@/shared/theme/presets";
import type { ThemeId, ThemePreset } from "@/shared/theme/presets";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

// ─── Public API ──────────────────────────────────────────────────────────────

export interface ThemePickerScreenProps {
  /** Currently-selected theme id (controlled) */
  selectedThemeId: ThemeId;
  onThemeChange: (id: ThemeId) => void;
  onContinue: () => void;
  onBack?: () => void;
  onSkip?: () => void;
  onSystemDefault?: () => void;
  /** Default "Continue". */
  ctaLabel?: string;
  /** Where in setting up this is. */
  step?: { number: number; total: number };
  /** In settings: what the title bar calls the page. */
  title?: string;
  testID?: string;
}

// ─── Sub-components ──────────────────────────────────────────────────────────

/** A small page in the colors of a theme: a card, two lines and a button. */
function Preview({ preset }: { preset: ThemePreset }): React.ReactElement {
  const { palette: p } = preset;
  return (
    <View
      style={[styles.preview, { backgroundColor: p.midnight[950] }]}
      accessibilityElementsHidden
      aria-hidden
    >
      <View style={[styles.previewCard, { backgroundColor: p.midnight[800] }]}>
        <View style={[styles.previewLine, { backgroundColor: p.warm[50], width: "70%" }]} />
        <View style={[styles.previewLine, { backgroundColor: p.warm[400], width: "50%" }]} />
      </View>
      <View style={styles.previewRow}>
        <View style={[styles.previewDot, { backgroundColor: p.aurora[300] }]} />
        <View style={[styles.previewDot, { backgroundColor: p.peach[300] }]} />
        <View style={[styles.previewButton, { backgroundColor: p.sage[300] }]} />
      </View>
    </View>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

export function ThemePickerScreen({
  selectedThemeId,
  onThemeChange,
  onContinue,
  onBack,
  onSkip,
  onSystemDefault,
  ctaLabel = "Continue",
  step,
  title,
  testID = "theme-picker-screen",
}: ThemePickerScreenProps): React.ReactElement {
  const { palette } = useTheme();
  // Honor reduced motion preference
  useReducedMotion();

  const handleCardPress = useCallback(
    (id: ThemeId) => {
      onThemeChange(id);
    },
    [onThemeChange],
  );

  const handleSystemDefault = useCallback(() => {
    if (onSystemDefault) {
      onSystemDefault();
    } else {
      onThemeChange("cosmic");
    }
  }, [onSystemDefault, onThemeChange]);

  const selectedLabel = presetList.find((p) => p.id === selectedThemeId)?.label ?? "Theme";

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={styles.screen}
    >
      {onBack || title ? <PageHeader title={title} onBack={onBack} leaveLabel="Go back" /> : null}

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          {step ? <StepProgress step={step.number} total={step.total} /> : null}
          {title ? null : (
            <Text
              testID="headline"
              accessibilityRole="header"
              style={[styles.headline, { color: palette.warm[50] }]}
            >
              Choose your colors
            </Text>
          )}
          <Text accessibilityRole="text" style={[styles.subtitleText, { color: palette.warm[200] }]}>
            {title ? "Choose your colors." : "You can change them any time in Settings."}
          </Text>
        </View>

        <View testID="theme-card-list" style={styles.cardList} accessibilityRole="none">
          {presetList.map((preset) => {
            const isSelected = preset.id === selectedThemeId;
            return (
              <TouchableOpacity
                key={preset.id}
                testID={`theme-card-${preset.id}`}
                style={[
                  styles.card,
                  {
                    backgroundColor: palette.midnight[800],
                    borderColor: isSelected ? palette.aurora[300] : "transparent",
                  },
                ]}
                onPress={() => handleCardPress(preset.id)}
                accessibilityRole="radio"
                accessibilityLabel={`${preset.label}: ${preset.description}`}
                {...a11yState({ checked: isSelected }, "radio")}
                activeOpacity={0.8}
              >
                <Preview preset={preset} />
                <View style={styles.cardFoot}>
                  <Text style={[styles.cardName, { color: palette.warm[50] }]}>{preset.label}</Text>
                  {/* The card itself says whether it is chosen. */}
                  {isSelected ? (
                    <View
                      testID={`card-check-${preset.id}`}
                      style={[styles.checkBadge, { backgroundColor: palette.aurora[300] }]}
                    >
                      <AppIcon name="check" size={14} color={palette.midnight[950]} />
                    </View>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity
          testID="system-default-link"
          style={styles.systemDefaultLink}
          onPress={handleSystemDefault}
          accessibilityRole="button"
          accessibilityLabel="Use the default theme"
        >
          <Text style={[styles.systemDefaultText, { color: palette.aurora[300] }]}>
            Use the default theme
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <FlowFooter skip={onSkip ? { accessibilityLabel: "Skip theme selection", label: "Skip", onPress: onSkip } : undefined}>
        <MainButton
          testID="continue-button"
          label={ctaLabel}
          onPress={onContinue}
          accessibilityLabel={`${ctaLabel} with ${selectedLabel}`}
        />
      </FlowFooter>
    </ScreenContainer>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    borderRadius: shape.card,
    borderWidth: 3,
    // Two beside each other on a phone, and the last as wide as the others.
    flexBasis: "46%",
    flexGrow: 1,
    gap: 8,
    maxWidth: "48.5%",
    padding: 8,
  },
  cardFoot: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    justifyContent: "space-between",
    minHeight: 24,
    paddingHorizontal: 4,
  },
  cardList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingBottom: 8,
    paddingHorizontal: 20,
  },
  cardName: { flexShrink: 1, fontFamily: "Inter_500Medium", fontSize: 16 },
  checkBadge: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 24,
    justifyContent: "center",
    width: 24,
  },
  headline: { fontFamily: "Fraunces_500Medium", fontSize: 32, lineHeight: 38 },
  hero: { gap: 12, paddingBottom: 24, paddingHorizontal: 20 },
  preview: { borderRadius: shape.field, gap: 8, height: 108, justifyContent: "space-between", padding: 10 },
  previewButton: { borderRadius: shape.pill, flex: 1, height: 16 },
  previewCard: { borderRadius: shape.tile, gap: 8, padding: 10 },
  previewDot: { borderRadius: shape.pill, height: 16, width: 16 },
  previewLine: { borderRadius: 4, height: 8 },
  previewRow: { flexDirection: "row", gap: 6 },
  screen: { flex: 1 },
  scroll: { flexGrow: 1 },
  subtitleText: { fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 23 },
  systemDefaultLink: { alignItems: "center", justifyContent: "center", minHeight: 44 },
  systemDefaultText: { fontFamily: "Inter_500Medium", fontSize: 16 },
});

export default ThemePickerScreen;
