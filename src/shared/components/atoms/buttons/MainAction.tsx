/** The one thing to do on an overview, always in the same corner, and in words. */
import React from "react";
import { Platform, StyleSheet, Text, TouchableOpacity } from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";

/** What a page has to leave free at its end, so that nothing stays under the button. */
export const MAIN_ACTION_SPACE = 96;

export function MainAction({
  icon,
  label,
  accessibilityLabel = label,
  onPress,
  testID,
}: {
  icon: string;
  label: string;
  /** Has to begin with the words one sees. */
  accessibilityLabel?: string;
  onPress: () => void;
  testID?: string;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.button, { backgroundColor: palette.peach[300] }]}
    >
      <AppIcon name={icon} size={22} color={palette.midnight[950]} />
      <Text
        style={{ color: palette.midnight[950], fontFamily: typography.fontFamily.sansSemibold, fontSize: 16 }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: shape.pill,
    bottom: 20,
    flexDirection: "row",
    gap: 8,
    height: 56,
    paddingHorizontal: 22,
    position: "absolute",
    right: 20,
    ...Platform.select({
      default: { elevation: 6, shadowColor: "#000", shadowOffset: { height: 6, width: 0 }, shadowOpacity: 0.3, shadowRadius: 12 },
      web: { boxShadow: "0 6px 16px rgba(0, 0, 0, 0.35)" } as object,
    }),
  },
});
