/** On a wide window, shows a flow as a dialog over the app; on a phone, as is. */
import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import { palette } from "@/shared/theme";
import { LayoutWidth, useIsWideWindow } from "./layout";

const DIALOG_WIDTH = 560;
const DIALOG_HEIGHT = 860;
const MARGIN = 32;

export function DialogFrame({
  label,
  onDismiss,
  children,
}: {
  /** What the dialog is, for screen readers. */
  label: string;
  onDismiss: () => void;
  children: React.ReactNode;
}): React.ReactElement {
  const isWide = useIsWideWindow();
  const { width, height } = useWindowDimensions();

  React.useEffect(() => {
    if (Platform.OS !== "web" || !isWide) return undefined;
    const closeOnEscape = (event: KeyboardEvent): void => {
      // A dialog inside this one (a time picker, say) closes first.
      if (event.key === "Escape" && !event.defaultPrevented) onDismiss();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isWide, onDismiss]);

  // The tree keeps its shape at both sizes. Resizing the window would
  // otherwise remount the flow and lose what was typed into it.
  return (
    <View style={isWide ? styles.backdrop : styles.fill}>
      {isWide ? (
        <Pressable
          testID="dialog-backdrop"
          style={styles.scrim}
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={`Close ${label}`}
        />
      ) : null}
      <View
        key="content"
        testID="dialog-content"
        aria-label={isWide ? label : undefined}
        role={isWide ? "dialog" : undefined}
        aria-modal={isWide}
        style={
          isWide
            ? [styles.dialog, { height: Math.min(DIALOG_HEIGHT, height - MARGIN * 2) }]
            : styles.fill
        }
      >
        <LayoutWidth width={isWide ? DIALOG_WIDTH : width}>{children}</LayoutWidth>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { alignItems: "center", flex: 1, justifyContent: "center" },
  dialog: {
    borderColor: palette.midnight[600],
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    width: DIALOG_WIDTH,
  },
  fill: { flex: 1 },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 8, 24, 0.72)",
  },
});
