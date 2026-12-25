/** A screen: safe areas, background, and a readable width on wide windows. */
import React from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../../../theme/useTheme";

/** Widest a single column gets before lines are hard to read. */
const COLUMN = 720;
/** Widest a screen gets that lays itself out in two columns. */
const TWO_COLUMNS = 1120;

interface ScreenContainerProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  backgroundColor?: string;
  /** The screen has its own two-column layout and wants the room for it. */
  wide?: boolean;
  testID?: string;
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  children,
  style,
  backgroundColor,
  wide = false,
  testID,
}) => {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        {
          backgroundColor: backgroundColor ?? palette.midnight[950],
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
        style,
      ]}
      {...scrollFromMargins}
    >
      <View style={[styles.content, { maxWidth: wide ? TWO_COLUMNS : COLUMN }]}>
        {children}
      </View>
    </View>
  );
};

/**
 * On wide windows the scrolling part is narrower than the screen. Without this
 * the mouse wheel would do nothing over the empty space on either side.
 */
const scrollFromMargins =
  Platform.OS === "web"
    ? {
        onWheel: (event: {
          target: unknown;
          currentTarget: HTMLElement;
          deltaY: number;
        }) => {
          if (event.target !== event.currentTarget) return;
          const scroller = [
            ...event.currentTarget.querySelectorAll<HTMLElement>("div"),
          ].find(
            (element) =>
              element.scrollHeight > element.clientHeight &&
              getComputedStyle(element).overflowY !== "visible" &&
              getComputedStyle(element).overflowY !== "hidden",
          );
          scroller?.scrollBy({ top: event.deltaY });
        },
      }
    : {};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    alignSelf: "center",
    flex: 1,
    width: "100%",
  },
});
