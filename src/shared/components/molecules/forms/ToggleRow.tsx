/**
 * ToggleRow — settings row with label, optional description, and a Toggle switch (prototype v4.2)
 *
 * Used on screen 37 Account Settings. Renders a full-width row with label text
 * on the left and a Toggle atom on the right. Tapping anywhere on the row fires
 * onValueChange.
 */

import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ToggleRowProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ToggleRow({
  label,
  description,
  value,
  onValueChange,
  disabled = false,
  testID,
  style,
}: ToggleRowProps): React.ReactElement {
  const { palette } = useTheme();

  const handlePress = () => {
    if (!disabled) {
      onValueChange(!value);
    }
  };

  return (
    <TouchableOpacity
      testID={testID}
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={disabled ? 1 : 0.85}
      accessibilityRole="switch"
      accessibilityLabel={label}
      {...a11yState({ checked: value, disabled }, "switch")}
      style={[
        styles.row,
        {
          borderBottomColor: palette.midnight[700],
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {/* Left: label + description */}
      <View style={styles.textColumn}>
        <Text style={[styles.label, { color: palette.warm[50] }]}>{label}</Text>
        {description ? (
          <Text style={[styles.description, { color: palette.warm[200] }]}>
            {description}
          </Text>
        ) : null}
      </View>

      {/* Drawn, not a second switch: the row itself is the control. */}
      <View
        style={[
          styles.track,
          {
            backgroundColor: value
              ? palette.aurora[500]
              : palette.midnight[600],
          },
        ]}
      >
        <View
          style={[
            styles.thumb,
            { backgroundColor: value ? palette.warm[50] : palette.warm[400] },
            value && styles.thumbOn,
          ]}
        />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  description: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    lineHeight: 19,
    marginTop: 2,
  },
  label: {
    fontFamily: "Inter_500Medium",
    fontSize: 16,
    lineHeight: 22,
  },
  row: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  textColumn: {
    flex: 1,
    marginRight: 12,
  },
  // The clear borders are drawn by high-contrast modes, which drop backgrounds:
  // without them the switch is not there at all.
  thumb: {
    borderColor: "transparent",
    borderRadius: shape.pill,
    borderWidth: 11,
    height: 22,
    width: 22,
  },
  thumbOn: { alignSelf: "flex-end" },
  track: {
    borderColor: "transparent",
    borderRadius: shape.field,
    borderWidth: 1,
    justifyContent: "center",
    padding: 2,
    width: 48,
  },
});

export default ToggleRow;
