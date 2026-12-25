/** Starts the keyboard at this button instead of the first. */
function StartAt({ button }: { button: React.RefObject<View | null> }): null {
  useEffect(() => {
    if (Platform.OS !== "web") return;
    // After the dialog's own effect, which notes where the focus has to go back to.
    queueMicrotask(() => (button.current as unknown as HTMLElement | null)?.focus());
  }, [button]);
  return null;
}

/**
 * Modal Component
 * @description Reusable modal overlay with title, content, and actions
 * @task Task 2.5.1: Modal Component (Sprint 2.5 - Molecules Overlay)
 * @phase Phase 3C: Refactored to use theme tokens
 *
 * Features:
 * - Title header with optional close button
 * - Customizable content area
 * - Action buttons (primary/secondary)
 * - Backdrop press dismiss
 * - Size variants (sm, md, lg)
 * - Full accessibility support
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal as RNModal,
  ScrollView,
  Platform,
  StyleSheet,
  useWindowDimensions,
  type ViewStyle,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";

import type { ModalProps, ModalSize } from "./Modal.types";
import { useIsCovered } from "../../../lock/covered";

import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState, SUBHEADING } from "@/shared/utils/a11y";

/**
 * Size configurations
 */
const sizeConfig: Record<
  ModalSize,
  { width: string; maxWidth: number; padding: number }
> = {
  sm: { width: "75%", maxWidth: 360, padding: 20 },
  md: { width: "85%", maxWidth: 480, padding: 24 },
  lg: { width: "95%", maxWidth: 640, padding: 24 },
};

/**
 * Modal Component
 *
 * @example
 * ```tsx
 * // Basic modal
 * <Modal
 *   visible={isOpen}
 *   onDismiss={() => setIsOpen(false)}
 *   title="Confirm Action"
 * >
 *   <Text>Are you sure?</Text>
 * </Modal>
 *
 * // With actions
 * <Modal
 *   visible={isOpen}
 *   onDismiss={() => setIsOpen(false)}
 *   title="Delete Item"
 *   showCloseButton
 *   actions={[
 *     { label: "Delete", onPress: handleDelete, variant: "danger" },
 *     { label: "Keep it", onPress: handleCancel, variant: "primary" },
 *   ]}
 * >
 *   <Text>This action cannot be undone.</Text>
 * </Modal>
 * ```
 */
export function Modal({
  visible,
  onDismiss,
  title,
  children,
  actions,
  showCloseButton = false,
  size = "md",
  dismissOnBackdropPress = true,
  isAlert = false,
  testID,
  accessibilityLabel,
  style,
  contentStyle,
}: ModalProps): React.ReactElement | null {
  const config = sizeConfig[size];
  const { palette, typography } = useTheme();
  // On a phone three buttons stand under each other.
  const isStacked =
    useWindowDimensions().width < 600 && (actions?.length ?? 0) > 2;

  // Where something can be deleted, Enter pressed twice must not do it.
  const safeButton = useRef<View>(null);
  const hasDanger = actions?.some(({ variant }) => variant === "danger") ?? false;

  // Compute container styles
  const containerStyle = useMemo(
    (): ViewStyle => ({
      width: config.width as any,
      // Lines stay readable on a wide screen.
      maxWidth: config.maxWidth,
      padding: config.padding,
      backgroundColor: palette.midnight[800],
      borderRadius: shape.sheet,
      maxHeight: "85%",
    }),
    [config, palette],
  );

  // Determine accessibility label
  const modalAccessibilityLabel = accessibilityLabel || title || "Modal";

  const isCovered = useIsCovered();
  // Keep the RN Modal mounted until its exit animation completes.
  // `internalVisible` stays true after `visible` turns false, and is only
  // cleared once the RN Modal fires onDismiss after the animation finishes.
  const [internalVisible, setInternalVisible] = useState(visible);

  useEffect(() => {
    if (visible) {
      setInternalVisible(true);
    }
    // When visible goes false we do NOT immediately set internalVisible to false —
    // we let the onDismiss callback (fired post-animation) do it.
  }, [visible]);

  const handleModalDismiss = () => {
    if (!visible) {
      setInternalVisible(false);
    }
    // Always propagate to the parent so consumers can react immediately
    onDismiss();
  };

  // In a browser the dialog itself is React Native's, which passes a name on.
  const webName =
    Platform.OS === "web" ? { "aria-label": modalAccessibilityLabel } : {};

  // Handle backdrop press
  const handleBackdropPress = () => {
    if (dismissOnBackdropPress) {
      handleModalDismiss();
    }
  };

  if (!internalVisible) {
    return null;
  }

  if (isCovered) return null;
  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleModalDismiss}
      onDismiss={() => {
        if (!visible) {
          setInternalVisible(false);
        }
      }}
      testID={testID}
      {...webName}
    >
      <View style={styles.overlay}>
        {/* Backdrop. In a browser a button here would be the first thing the
            keyboard lands on, with no name and nothing to see. Escape and the
            close button do its work. */}
        {Platform.OS === "web" ? (
          <View
            testID={testID ? `${testID}-backdrop` : "modal-backdrop"}
            style={styles.backdrop}
            aria-hidden
            {...({ onClick: handleBackdropPress } as object)}
          />
        ) : (
          <Pressable
            testID={testID ? `${testID}-backdrop` : "modal-backdrop"}
            style={styles.backdrop}
            onPress={handleBackdropPress}
            accessibilityRole="button"
            accessibilityLabel="Close"
          />
        )}

        {/* Modal Container */}
        <View
          testID={testID ? `${testID}-container` : "modal-container"}
          style={[containerStyle, style]}
          {...(Platform.OS === "web"
            ? {}
            : { accessibilityLabel: modalAccessibilityLabel })}
          accessibilityViewIsModal
        >
          {/* Header */}
          {(title || showCloseButton) && (
            <View style={styles.header}>
              {title ? (
                <Text
                  {...SUBHEADING}
                  style={[
                    styles.title,
                    {
                      color: palette.warm[50],
                      fontFamily: typography.fontFamily.display,
                    },
                  ]}
                >
                  {title}
                </Text>
              ) : (
                <View style={styles.titleSpacer} />
              )}
              {showCloseButton && (
                <Pressable
                  testID={
                    testID ? `${testID}-close-button` : "modal-close-button"
                  }
                  onPress={handleModalDismiss}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  style={({ pressed }) => [
                    styles.closeButton,
                    pressed && styles.closeButtonPressed,
                  ]}
                >
                  <Icon
                    name="close-outline"
                    size={24}
                    color={palette.warm[200]}
                  />
                </Pressable>
              )}
            </View>
          )}

          {/* Content: scrolls when the window or large text leaves no room. */}
          {children && (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.content, contentStyle]}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          )}

          {/* Actions */}
          {actions && actions.length > 0 && (
            <View
              testID={testID ? `${testID}-actions` : "modal-actions"}
              style={[styles.actions, isStacked && styles.stacked]}
            >
              {hasDanger ? <StartAt button={safeButton} /> : null}
              {actions.map((action, index) => {
                const isPrimary = action.variant === "primary";
                const isDisabled = action.disabled;
                const isSafeOne = isPrimary && hasDanger;

                return (
                  <Pressable
                    key={`action-${index}`}
                    ref={isSafeOne ? safeButton : undefined}
                    testID={
                      testID
                        ? `${testID}-action-${index}`
                        : `modal-action-${index}`
                    }
                    onPress={action.onPress}
                    disabled={isDisabled}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    {...a11yState({ disabled: isDisabled }, "button")}
                    style={({ pressed }) => [
                      styles.actionButton,
                      {
                        backgroundColor:
                          isPrimary && !isDisabled
                            ? palette.sage[300]
                            : palette.midnight[700],
                      },
                      pressed && !isDisabled && styles.actionButtonPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionButtonText,
                        {
                          color: isDisabled
                            ? palette.warm[400]
                            : isPrimary
                              ? palette.midnight[950]
                              : action.variant === "danger"
                                ? palette.peach[300]
                                : palette.warm[50],
                          fontFamily: typography.fontFamily.sansSemibold,
                        },
                      ]}
                    >
                      {action.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </View>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    alignItems: "center",
    borderRadius: shape.pill,
    justifyContent: "center",
    minHeight: 48,
    minWidth: 96,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  actionButtonPressed: {
    opacity: 0.8,
  },
  actionButtonText: {
    fontSize: 16,
    textAlign: "center",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "flex-end",
    marginTop: 8,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
  },
  closeButton: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  closeButtonPressed: {
    opacity: 0.7,
  },
  content: {
    paddingBottom: 16,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  overlay: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  stacked: {
    alignItems: "stretch",
    flexDirection: "column",
    flexWrap: "nowrap",
  },
  title: {
    flex: 1,
    fontSize: 22,
    lineHeight: 28,
    marginRight: 8,
  },
  titleSpacer: {
    flex: 1,
  },
});

export default Modal;
