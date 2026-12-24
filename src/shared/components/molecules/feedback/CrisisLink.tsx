/** The way to a person, for pages that have no menu. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";

export function CrisisLink({
  onPress,
  testID = "crisis-support-link",
}: {
  onPress: () => void;
  testID?: string;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint="Opens phone and text lines. No account needed"
      style={styles.link}
    >
      <Text style={{ color: palette.peach[300], fontFamily: typography.fontFamily.sansMedium }}>
        Need help now? Crisis support
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  link: { alignItems: "center", justifyContent: "center", minHeight: 44 },
});
