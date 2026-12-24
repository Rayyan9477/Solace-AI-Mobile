/** Crisis support in the corner of an overview, where no side menu has it. */
import React from "react";
import { StyleSheet, TouchableOpacity } from "react-native";

import { AppIcon } from "../../shared/components/atoms/display/AppIcon";
import { useIsWideWindow } from "../../shared/layout/layout";
import { useTheme } from "../../shared/theme/useTheme";
import { useCrisisCheck } from "./useCrisisCheck";

export function SupportButton({
  navigation,
}: {
  navigation: { getParent: () => unknown };
}): React.ReactElement | null {
  const { palette } = useTheme();
  const { openSupport } = useCrisisCheck(navigation);
  if (useIsWideWindow()) return null;
  return (
    <TouchableOpacity
      testID="crisis-support-button"
      onPress={openSupport}
      accessibilityRole="button"
      accessibilityLabel="Crisis support"
      style={[
        styles.button,
        { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
      ]}
    >
      <AppIcon name="phone" size={18} color={palette.peach[300]} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
});
