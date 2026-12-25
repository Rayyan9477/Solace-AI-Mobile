/** A tag: to choose while writing, or only to read on what was written. */
import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { Chip } from "@/shared/components/primitives/Chip";
import { useHaptic } from "@/shared/hooks/useHaptic";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";

export interface HashtagChipProps {
  /** Without the "#", which is added to tags. */
  label: string;
  /** False for other choices in the same look, which then have no "#". */
  isTag?: boolean;
  selected?: boolean;
  /** Without it, it is only to read. */
  onPress?: () => void;
  testID?: string;
}

export function HashtagChip({
  label,
  isTag = true,
  selected = false,
  onPress,
  testID,
}: HashtagChipProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const haptic = useHaptic();
  const name = isTag ? `hashtag ${label}` : label;
  const shown = isTag ? `#${label}` : label;

  if (onPress) {
    return (
      <Chip
        testID={testID}
        label={shown}
        accessibilityLabel={name}
        selected={selected}
        onPress={() => {
          haptic.selection();
          onPress();
        }}
      />
    );
  }
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={name}
      style={[styles.tag, { backgroundColor: palette.midnight[800] }]}
    >
      <Text style={[styles.label, { color: palette.warm[200], fontFamily: typography.fontFamily.sansMedium }]}>
        {shown}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, lineHeight: 20 },
  // Smaller than what can be pressed, so that it does not look like it.
  tag: { alignSelf: "flex-start", borderRadius: shape.pill, paddingHorizontal: 12, paddingVertical: 6 },
});
