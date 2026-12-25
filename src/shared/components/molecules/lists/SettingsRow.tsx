/**
 * SettingsRow — settings list row molecule (prototype v4.2)
 *
 * Used on screens 09 Profile and 37 Account Settings. Renders an icon tile +
 * name and value + optional right slot (badge / chevron / custom node).
 *
 * Min height 56px, 44×44 touch target enforced via minHeight on outer press.
 */

import React from "react";
import { TouchableOpacity, View, Text, StyleSheet } from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import {
  IconTile,
  type IconTileHue,
} from "@/shared/components/primitives/IconTile";
import { useHaptic } from "@/shared/hooks/useHaptic";
import { useTheme } from "@/shared/theme/useTheme";
import { shape } from "@/shared/theme/shape";

export interface SettingsRowProps {
  /** Lucide name for the leading IconTile */
  iconName: string;
  /** Palette hue family for the tile. Default "sage". */
  iconHue?: IconTileHue;
  label: string;
  description?: string;
  /** How it is set now, e.g. "On". */
  value?: string;
  /** Peach pill badge count */
  badgeCount?: number;
  /** Overrides value/badge if provided (e.g., a Toggle) */
  rightSlot?: React.ReactNode;
  /** Default true; auto-false when rightSlot or value present */
  showChevron?: boolean;
  /** When true, label/icon render in peach[300] */
  destructive?: boolean;
  onPress?: () => void;
  accessibilityHint?: string;
  testID?: string;
}

export function SettingsRow({
  iconName,
  iconHue = "sage",
  label,
  description,
  value,
  badgeCount,
  rightSlot,
  showChevron,
  destructive = false,
  onPress,
  accessibilityHint,
  testID,
}: SettingsRowProps): React.ReactElement {
  const { palette } = useTheme();
  const haptic = useHaptic();

  // An arrow says that pressing leads somewhere.
  const resolvedShowChevron = showChevron ?? Boolean(onPress && !rightSlot);

  const handlePress = onPress
    ? () => {
        haptic.light();
        onPress();
      }
    : undefined;

  const effectiveHue: IconTileHue = destructive ? "peach" : iconHue;
  const labelColor = destructive ? palette.peach[300] : palette.warm[50];

  return (
    <TouchableOpacity
      testID={testID}
      onPress={handlePress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityHint={accessibilityHint}
      style={styles.row}
    >
      {/* Leading icon tile */}
      <IconTile
        iconName={iconName}
        hue={effectiveHue}
        size={40}
        variant="soft"
        style={styles.iconTile}
      />

      {/* The name, and under it how it is set: nothing is cut off. */}
      <View style={styles.labelColumn}>
        <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
        {value !== undefined ? (
          <Text style={[styles.description, { color: palette.warm[200] }]}>
            {value}
          </Text>
        ) : null}
        {description ? (
          <Text style={[styles.description, { color: palette.warm[200] }]}>
            {description}
          </Text>
        ) : null}
      </View>

      {rightSlot ? (
        <View style={styles.rightSlot}>{rightSlot}</View>
      ) : badgeCount ? (
        <View
          style={[styles.badge, { backgroundColor: palette.peach[300] }]}
          accessibilityLabel={`${badgeCount} notifications`}
        >
          <Text style={[styles.badgeText, { color: palette.midnight[950] }]}>
            {badgeCount}
          </Text>
        </View>
      ) : null}

      {resolvedShowChevron ? (
        <View
          style={styles.chevron}
          accessibilityElementsHidden
          aria-hidden
          importantForAccessibility="no-hide-descendants"
        >
          <AppIcon name="chevron-forward" size={20} color={palette.warm[400]} />
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 22,
    justifyContent: "center",
    marginLeft: 8,
    minWidth: 22,
    paddingHorizontal: 6,
  },
  badgeText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
  },
  chevron: {
    marginLeft: 4,
  },
  description: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  iconTile: {
    flexShrink: 0,
    marginRight: 14,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 22,
  },
  labelColumn: {
    flex: 1,
    gap: 2,
    justifyContent: "center",
  },
  rightSlot: {
    marginLeft: 8,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});

export default SettingsRow;
