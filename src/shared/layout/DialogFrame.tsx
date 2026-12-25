/** On a wide window, shows a flow as a dialog over the app; on a phone, as is. */
import React from "react";
import { shape } from "../theme/shape";
import {
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { LayoutWidth, useIsShortWindow, useIsWideWindow } from "./layout";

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
  const { palette } = useTheme();
  const hasRoom = !useIsShortWindow();
  const isWide = useIsWideWindow() && hasRoom;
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

  const content = React.useRef<View>(null);
  useFocusInside(content, isWide);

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
        ref={content}
        tabIndex={isWide ? -1 : undefined}
        testID="dialog-content"
        aria-label={isWide ? label : undefined}
        role={isWide ? "dialog" : undefined}
        aria-modal={isWide || undefined}
        style={
          isWide
            ? [styles.dialog, { borderColor: palette.midnight[600], height: Math.min(DIALOG_HEIGHT, height - MARGIN * 2) }]
            : styles.fill
        }
      >
        <LayoutWidth width={isWide ? DIALOG_WIDTH : width}>{children}</LayoutWidth>
      </View>
    </View>
  );
}

/**
 * Moves the keyboard into the dialog, keeps it there, and puts it back after.
 * Without this Tab went on through the page behind, which cannot be seen.
 */
function useFocusInside(content: React.RefObject<View | null>, isActive: boolean): void {
  React.useEffect(() => {
    if (Platform.OS !== "web" || !isActive) return undefined;
    // In a browser the ref is the element itself.
    const dialog = content.current as unknown as HTMLElement | null;
    if (!dialog) return undefined;
    const before = document.activeElement as HTMLElement | null;
    // A field that asked for the focus keeps it.
    if (!dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });

    const keepInside = (event: KeyboardEvent): void => {
      const active = document.activeElement as HTMLElement | null;
      // A dialog opened from this one is elsewhere in the page, with its own rules.
      const other = active?.closest('[aria-modal="true"]');
      if (event.key !== "Tab" || (other && other !== dialog)) return;
      const stops = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((element) =>
        element.checkVisibility(),
      );
      const first = stops[0];
      const last = stops.at(-1);
      if (!first || !last) {
        // Still loading: nothing to go to yet, and nowhere else to go.
        event.preventDefault();
        dialog.focus({ preventScroll: true });
        return;
      }
      const isLeaving =
        !active ||
        !dialog.contains(active) ||
        (event.shiftKey ? active === first || active === dialog : active === last);
      if (!isLeaving) return;
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    };
    document.addEventListener("keydown", keepInside);
    return () => {
      document.removeEventListener("keydown", keepInside);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [content, isActive]);
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

const styles = StyleSheet.create({
  backdrop: { alignItems: "center", flex: 1, justifyContent: "center" },
  dialog: {
    borderRadius: shape.sheet,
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
