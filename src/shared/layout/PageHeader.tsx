/**
 * The top of every page: the way back always on the left, help always on the
 * right, and in large letters what the page is.
 */
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";
import { HelpButton } from "./Help";
import { useIsShortWindow } from "./layout";

interface Action {
  /** Read out, so in full words. */
  readonly label: string;
  readonly onPress: () => void;
  readonly testID?: string;
}

export interface PageHeaderProps {
  /** Left out only where the page itself starts with its question. */
  title?: string;
  /** One line on what the page is for, or how it stands. */
  subtitle?: string;
  onBack?: () => void;
  /** Instead of `onBack`, for what opens over the app and is finished or left. */
  onClose?: () => void;
  /** Read out in place of "Back" or "Close". */
  leaveLabel?: string;
  leaveTestID?: string;
  /** At most two. More belongs on the page. */
  icons?: readonly (Action & { readonly icon: string; readonly hasDot?: boolean })[];
  /** The one thing to do here, in words: "Save". */
  action?: Action & { readonly disabled?: boolean };
  /** Where help is the page itself. */
  hideHelp?: boolean;
  testID?: string;
}

export function RoundButton({
  icon,
  label,
  onPress,
  testID,
  hasDot,
}: Action & { icon: string; hasDot?: boolean }): React.ReactElement {
  const { palette } = useTheme();
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.round, { backgroundColor: palette.midnight[700] }]}
    >
      <AppIcon name={icon} size={20} color={palette.warm[100]} />
      {hasDot ? (
        <View
          testID={testID ? `${testID}-dot` : undefined}
          style={[styles.dot, { backgroundColor: palette.peach[300] }]}
        />
      ) : null}
    </TouchableOpacity>
  );
}

export function PageHeader({
  title,
  subtitle,
  onBack,
  onClose,
  leaveLabel,
  leaveTestID,
  icons = [],
  action,
  hideHelp = false,
  testID = "page-header",
}: PageHeaderProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const isShort = useIsShortWindow();
  const leave = onBack ?? onClose;

  const words = title ? (
    <View style={styles.words}>
      <Text
        testID={`${testID}-title`}
        accessibilityRole="header"
        style={[
          styles.title,
          isShort && styles.shortTitle,
          { color: palette.warm[50], fontFamily: typography.fontFamily.display },
        ]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text
          testID={`${testID}-subtitle`}
          style={[styles.subtitle, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  ) : null;
  // One line for everything where there is nothing to go back to, or no height.
  const isOneLine = !leave || isShort;

  return (
    <View testID={testID} style={[styles.header, isShort && styles.shortHeader]}>
      <View style={styles.bar}>
        {leave ? (
          <RoundButton
            icon={onBack ? "arrow-left" : "x"}
            label={leaveLabel ?? (onBack ? "Back" : "Close")}
            onPress={leave}
            testID={leaveTestID ?? (onBack ? "back-button" : "close-button")}
          />
        ) : null}
        {isOneLine ? <View style={styles.fill}>{words}</View> : <View style={styles.fill} />}
        {icons.map((one) => (
          <RoundButton key={one.label} {...one} />
        ))}
        {action ? (
          <TouchableOpacity
            testID={action.testID}
            onPress={action.onPress}
            disabled={action.disabled}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            {...a11yState({ disabled: action.disabled }, "button")}
            style={[
              styles.action,
              { backgroundColor: action.disabled ? palette.midnight[700] : palette.sage[300] },
            ]}
          >
            <Text
              style={{
                color: action.disabled ? palette.warm[200] : palette.midnight[950],
                fontFamily: typography.fontFamily.sansSemibold,
                fontSize: 16,
              }}
            >
              {action.label}
            </Text>
          </TouchableOpacity>
        ) : null}
        {/* Last, so that it never moves. */}
        {hideHelp ? null : <HelpButton />}
      </View>
      {isOneLine ? null : words}
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    borderRadius: shape.pill,
    height: 44,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  bar: { alignItems: "center", flexDirection: "row", gap: 8, minHeight: 44 },
  dot: { borderRadius: 5, height: 10, position: "absolute", right: 10, top: 10, width: 10 },
  fill: { flex: 1 },
  header: { gap: 16, paddingBottom: 16, paddingHorizontal: 20, paddingTop: 16 },
  round: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  shortHeader: { paddingBottom: 4, paddingTop: 4 },
  shortTitle: { fontSize: 20, lineHeight: 26 },
  subtitle: { fontSize: 16, lineHeight: 23 },
  title: { fontSize: 32, letterSpacing: -0.4, lineHeight: 38 },
  words: { gap: 4 },
});
