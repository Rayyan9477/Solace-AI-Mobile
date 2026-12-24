/** The five faces to choose from, as large as there is room for. */
import React from "react";
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { useTheme } from "../../theme/useTheme";
import { a11yState } from "../../utils/a11y";
import { MOOD_LABELS, MOOD_LEVELS, MoodFace, type MoodLevel } from "./MoodFace";
import { useMeasuredWidth } from "./useChart";

/** Around each face: a ring when it is chosen, and air. */
const AROUND = 8;

export interface MoodPickerProps {
  value: MoodLevel | null;
  onChange: (level: MoodLevel) => void;
  /** The largest a face gets. */
  size?: number;
  accessibilityLabel: string;
  testID?: string;
  /** One below the other, each with its word. */
  isList?: boolean;
  /** Faces are called `${faceTestID}-1` to `-5`. */
  faceTestID?: string;
  style?: StyleProp<ViewStyle>;
}

interface KeyEvent {
  readonly key: string;
  readonly currentTarget: unknown;
  preventDefault(): void;
}

/**
 * Arrow keys go from face to face. They do not choose: in some places choosing
 * one saves a check-in at once.
 */
function moveWithArrows(event: KeyEvent): void {
  const step = { ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  const faces = [
    ...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]'),
  ];
  const now = faces.indexOf(document.activeElement as HTMLElement);
  event.preventDefault();
  faces[(now + step + faces.length) % faces.length]?.focus();
}

export function MoodPicker({
  value,
  onChange,
  size = 44,
  isList = false,
  accessibilityLabel,
  testID,
  faceTestID = "mood-face",
  style,
}: MoodPickerProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { width, onLayout } = useMeasuredWidth((size + AROUND) * MOOD_LEVELS.length);
  const fitting = isList ? size : Math.min(size, Math.floor(width / MOOD_LEVELS.length) - AROUND);
  const onKeyDown = Platform.OS === "web" ? { onKeyDown: moveWithArrows } : null;

  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={onLayout}
      style={[isList ? styles.list : styles.row, style]}
      {...onKeyDown}
    >
      {MOOD_LEVELS.map((level) => {
        const isChosen = value === level;
        return (
          <TouchableOpacity
            key={level}
            testID={`${faceTestID}-${level}`}
            onPress={() => onChange(level)}
            accessibilityRole="radio"
            accessibilityLabel={MOOD_LABELS[level]}
            {...a11yState({ checked: isChosen }, "radio")}
            hitSlop={{ bottom: 6, top: 6 }}
            style={[
              isList ? [styles.option, { backgroundColor: palette.midnight[800] }] : styles.face,
              { borderColor: isChosen ? palette.aurora[300] : "transparent" },
            ]}
          >
            <MoodFace level={level} size={fitting} selected={isChosen} interactive />
            {isList ? (
              <Text style={[styles.word, { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium }]}>
                {MOOD_LABELS[level]}
              </Text>
            ) : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  face: { borderRadius: 999, borderWidth: 2, padding: 2 },
  list: { gap: 8 },
  option: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 2,
    flexDirection: "row",
    gap: 16,
    padding: 6,
  },
  row: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  word: { flexShrink: 1, fontSize: 18, lineHeight: 24 },
});
