/** A choice to press: a filter, a suggestion, a feeling. Chosen shows with a tick, not by color alone. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";

export interface ChipProps {
  label: string;
  /** Read out in place of the label. */
  accessibilityLabel?: string;
  onPress: () => void;
  /** Left out for what is only pressed, never chosen. */
  selected?: boolean;
  role?: "button" | "tab" | "radio";
  testID?: string;
}

export function Chip({ accessibilityLabel, label, onPress, selected, role = "button", testID }: ChipProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const color = selected ? palette.aurora[300] : palette.warm[100];
  const state =
    selected === undefined ? undefined : role === "radio" ? { checked: selected } : { selected };
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      {...a11yState(state, role)}
      style={[
        styles.chip,
        {
          backgroundColor: palette.midnight[800],
          borderColor: selected ? palette.aurora[300] : "transparent",
        },
      ]}
    >
      {selected ? <AppIcon name="check" size={16} color={color} /> : null}
      <Text style={[styles.label, { color, fontFamily: typography.fontFamily.sansMedium }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: "center",
    borderRadius: shape.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  label: { flexShrink: 1, fontSize: 16 },
});
