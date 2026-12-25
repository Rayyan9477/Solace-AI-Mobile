/** The buttons of whatever plays: the main one in words, and one at each side. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";

export interface SideControl {
  readonly icon: string;
  readonly label: string;
  /** Read out in place of the label, where that is too short. */
  readonly name?: string;
  readonly onPress: () => void;
  readonly testID: string;
}

export interface TransportControlsProps {
  readonly isPlaying: boolean;
  readonly onPlayPause: () => void;
  readonly playTestID: string;
  /** Read out in place of "Play", "Resume" or "Pause". */
  readonly playName?: string;
  /** For what was running already. */
  readonly playLabel?: string;
  readonly left?: SideControl;
  readonly right?: SideControl;
  readonly isShort?: boolean;
}

export function TransportControls({
  isPlaying,
  onPlayPause,
  playTestID,
  playName,
  playLabel = "Play",
  left,
  right,
  isShort = false,
}: TransportControlsProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const label = isPlaying ? "Pause" : playLabel;
  return (
    <View accessibilityRole="toolbar" style={[styles.row, isShort && styles.short]}>
      {left ? <Side {...left} /> : null}
      <TouchableOpacity
        testID={playTestID}
        onPress={onPlayPause}
        accessibilityRole="button"
        accessibilityLabel={playName ?? label}
        style={[styles.play, { backgroundColor: palette.sage[300] }]}
      >
        <AppIcon name={isPlaying ? "pause" : "play"} size={24} color={palette.midnight[950]} />
        <Text style={[styles.playLabel, { color: palette.midnight[950], fontFamily: typography.fontFamily.sansSemibold }]}>
          {label}
        </Text>
      </TouchableOpacity>
      {right ? <Side {...right} /> : null}
    </View>
  );
}

function Side({ icon, label, name, onPress, testID }: SideControl): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name ?? label}
      style={styles.side}
    >
      <AppIcon name={icon} size={22} color={palette.warm[100]} />
      <Text style={[styles.sideLabel, { color: palette.warm[100], fontFamily: typography.fontFamily.sansMedium }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  play: {
    alignItems: "center",
    borderRadius: shape.pill,
    flexDirection: "row",
    gap: 10,
    height: 64,
    justifyContent: "center",
    minWidth: 132,
    paddingHorizontal: 20,
  },
  playLabel: { fontSize: 18 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingBottom: 24,
    paddingHorizontal: 8,
    paddingTop: 8,
  },
  short: { paddingBottom: 6, paddingTop: 0 },
  side: { alignItems: "center", flexBasis: 84, flexShrink: 1, gap: 4, justifyContent: "center", minHeight: 56 },
  sideLabel: { fontSize: 14, lineHeight: 19, textAlign: "center" },
});

export default TransportControls;
