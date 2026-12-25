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
import { shape } from "@/shared/theme/shape";

/** Around each face: a ring when it is chosen, and air. */
const AROUND = 8;

export interface MoodPickerProps {
  value: MoodLevel | null;
  onChange: (level: MoodLevel) => void;
  /** The largest a face gets. */
  size?: number;
  accessibilityLabel: string;
  testID?: string;
  /** One below the other, each with its word. Else in a row, with the words of both ends, then of the one chosen. */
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

  const faces = (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={onLayout}
      style={isList ? [styles.list, style] : styles.row}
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
  if (isList) return faces;

  // Not by the faces alone. Screen readers have the word on each face already.
  const words = value ? [value] : ([1, 5] as const);
  return (
    <View style={style}>
      {faces}
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.words, value ? styles.chosenWord : null]}
      >
        {words.map((level) => (
          <Text
            key={level}
            style={[styles.small, { color: palette.warm[value ? 50 : 200], fontFamily: typography.fontFamily.sansMedium }]}
          >
            {MOOD_LABELS[level]}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chosenWord: { justifyContent: "center" },
  face: { borderRadius: shape.pill, borderWidth: 2, padding: 2 },
  list: { gap: 8 },
  option: {
    alignItems: "center",
    borderRadius: shape.pill,
    borderWidth: 2,
    flexDirection: "row",
    gap: 16,
    padding: 6,
  },
  row: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  small: { fontSize: 14, lineHeight: 20 },
  word: { flexShrink: 1, fontSize: 18, lineHeight: 24 },
  words: { flexDirection: "row", gap: 16, justifyContent: "space-between", marginTop: 8 },
});
