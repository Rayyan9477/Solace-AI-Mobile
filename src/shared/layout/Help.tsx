/** The way to a person, in the same place on every page. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { useTheme } from "@/shared/theme/useTheme";
import { shape } from "@/shared/theme/shape";

/** Opens crisis support. Null where the menu beside the page has it already. */
export const HelpContext = React.createContext<(() => void) | null>(null);

export function HelpButton(): React.ReactElement | null {
  const { palette, typography } = useTheme();
  const openHelp = React.useContext(HelpContext);
  if (!openHelp) return null;
  return (
    <TouchableOpacity
      testID="help-button"
      onPress={openHelp}
      accessibilityRole="button"
      accessibilityLabel="Get help"
      accessibilityHint="People to call or text, day and night"
      style={[styles.button, { borderColor: `${palette.peach[300]}80` }]}
    >
      <AppIcon name="phone" size={18} color={palette.peach[300]} />
      <Text style={{ color: palette.peach[300], fontFamily: typography.fontFamily.sansSemibold, fontSize: 14 }}>
        Help
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: shape.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    height: 44,
    paddingHorizontal: 14,
  },
});
