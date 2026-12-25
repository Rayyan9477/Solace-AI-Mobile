/**
 * A short message over the page: light on the dark app, so that it is noticed,
 * and above the buttons at the bottom, so that they can still be pressed.
 */
import React, { useEffect } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { AppIcon } from "../../atoms/display/AppIcon";
import { useTheme } from "../../../theme/useTheme";
import { shape } from "../../../theme/shape";
import type { ToastProps, ToastVariant } from "./Toast.types";

const ICONS: Record<ToastVariant, string> = {
  error: "alert-circle-outline",
  info: "information-circle-outline",
  success: "checkmark-circle-outline",
  warning: "warning-outline",
};

export function Toast({
  visible,
  message,
  variant = "info",
  position = "bottom",
  duration = 4000,
  onDismiss,
  action,
  icon,
  showCloseButton = false,
  testID,
  accessibilityLabel,
  accessibilityLiveRegion = "polite",
  style,
}: ToastProps): React.ReactElement | null {
  const { palette, typography } = useTheme();

  useEffect(() => {
    if (!visible || duration <= 0 || !onDismiss) return undefined;
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [visible, duration, onDismiss]);

  if (!visible) return null;
  const ink = palette.midnight[950];

  return (
    <View
      testID={testID}
      style={[
        styles.toast,
        position === "top" ? styles.top : styles.bottom,
        { backgroundColor: palette.warm[50] },
        style,
      ]}
      accessibilityRole="alert"
      accessibilityLabel={accessibilityLabel || message}
      accessibilityLiveRegion={accessibilityLiveRegion}
    >
      {icon ?? (
        <View testID={testID ? `${testID}-icon` : "toast-icon"}>
          <AppIcon name={ICONS[variant]} size={22} color={ink} />
        </View>
      )}
      <Text style={[styles.message, { color: ink, fontFamily: typography.fontFamily.sansMedium }]}>
        {message}
      </Text>
      {action ? (
        <Pressable
          testID={testID ? `${testID}-action` : "toast-action"}
          onPress={action.onPress}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          style={styles.action}
        >
          <Text style={[styles.actionText, { color: ink, fontFamily: typography.fontFamily.sansSemibold }]}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
      {showCloseButton ? (
        <Pressable
          testID={testID ? `${testID}-close-button` : "toast-close-button"}
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          style={styles.close}
        >
          <AppIcon name="x" size={20} color={ink} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  action: { justifyContent: "center", minHeight: 44, paddingHorizontal: 8 },
  actionText: { fontSize: 16, textDecorationLine: "underline" },
  // Over the main button of a page, and over "Save" of one to fill in.
  bottom: { bottom: 88 },
  close: { alignItems: "center", height: 44, justifyContent: "center", marginRight: -8, width: 44 },
  message: { flex: 1, fontSize: 16, lineHeight: 23, paddingVertical: 6 },
  toast: {
    alignItems: "center",
    alignSelf: "center",
    borderRadius: shape.field,
    flexDirection: "row",
    gap: 10,
    left: 20,
    marginHorizontal: "auto",
    maxWidth: 480,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 6,
    position: "absolute",
    right: 20,
    ...Platform.select({
      default: { elevation: 8, shadowColor: "#000", shadowOffset: { height: 6, width: 0 }, shadowOpacity: 0.35, shadowRadius: 16 },
      web: { boxShadow: "0 6px 20px rgba(0, 0, 0, 0.45)" } as object,
    }),
  },
  top: { top: 60 },
});

export default Toast;
