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

import React, { useMemo, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal as RNModal,
  Platform,
  StyleSheet,
  type ViewStyle,
  type TextStyle,
} from "react-native";

import { useIsCovered } from "../../../lock/covered";
import Icon from "react-native-vector-icons/Ionicons";
import type { ModalProps, ModalSize } from "./Modal.types";
import { palette } from "../../../theme";
import { a11yState, SUBHEADING } from "@/shared/utils/a11y";


/**
 * Color tokens from theme
 */
const colors = {
  // Backdrop
  backdrop: `${palette.midnight[950]}${palette.alpha[60]}`,

  // Modal
  background: palette.midnight[950],
  border: palette.midnight[800],

  // Text
  title: palette.warm[100],
  content: palette.warm[200],

  // Buttons
  primaryButton: palette.indigo[400],
  primaryButtonText: palette.warm[50],
  secondaryButton: "transparent",
  secondaryButtonText: palette.indigo[400],
  disabledButton: palette.midnight[800],
  disabledButtonText: palette.warm[500],

  // Close button
  closeButton: palette.warm[400],
};

/**
 * Size configurations
 */
const sizeConfig: Record<ModalSize, { width: string; maxWidth: number; padding: number }> = {
  sm: { width: "75%", maxWidth: 360, padding: 16 },
  md: { width: "85%", maxWidth: 480, padding: 20 },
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
 *     { label: "Cancel", onPress: handleCancel, variant: "secondary" },
 *     { label: "Delete", onPress: handleDelete, variant: "primary" },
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

  // Compute container styles
  const containerStyle = useMemo((): ViewStyle => ({
    width: config.width as any,
    // Lines stay readable on a wide screen.
    maxWidth: config.maxWidth,
    padding: config.padding,
    backgroundColor: colors.background,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: "80%",
  }), [config]);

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
          {...(Platform.OS === "web" ? {} : { accessibilityLabel: modalAccessibilityLabel })}
          accessibilityViewIsModal
        >
          {/* Header */}
          {(title || showCloseButton) && (
            <View style={styles.header}>
              {title ? (
                <Text {...SUBHEADING} style={styles.title} numberOfLines={2}>
                  {title}
                </Text>
              ) : (
                <View style={styles.titleSpacer} />
              )}
              {showCloseButton && (
                <Pressable
                  testID={testID ? `${testID}-close-button` : "modal-close-button"}
                  onPress={handleModalDismiss}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  style={({ pressed }) => [
                    styles.closeButton,
                    pressed && styles.closeButtonPressed,
                  ]}
                  hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
                >
                  <Icon name="close-outline" size={20} color={colors.closeButton} />
                </Pressable>
              )}
            </View>
          )}

          {/* Content */}
          {children && (
            <View style={[styles.content, contentStyle]}>{children}</View>
          )}

          {/* Actions */}
          {actions && actions.length > 0 && (
            <View
              testID={testID ? `${testID}-actions` : "modal-actions"}
              style={styles.actions}
            >
              {actions.map((action, index) => {
                const isPrimary = action.variant === "primary";
                const isDisabled = action.disabled;

                return (
                  <Pressable
                    key={`action-${index}`}
                    testID={testID ? `${testID}-action-${index}` : `modal-action-${index}`}
                    onPress={action.onPress}
                    disabled={isDisabled}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    {...a11yState({ disabled: isDisabled }, "button")}
                    style={({ pressed }) => [
                      styles.actionButton,
                      isPrimary ? styles.primaryButton : styles.secondaryButton,
                      isDisabled && styles.disabledButton,
                      pressed && !isDisabled && styles.actionButtonPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionButtonText,
                        isPrimary ? styles.primaryButtonText : styles.secondaryButtonText,
                        isDisabled && styles.disabledButtonText,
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
    borderRadius: 12,
    minWidth: 80,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  actionButtonPressed: {
    opacity: 0.8,
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  actions: {
    flexDirection: "row",
    // Three of them do not fit beside each other on a phone.
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "flex-end",
    marginTop: 8,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.backdrop,
  },
  closeButton: {
    borderRadius: 8,
    padding: 4,
  },
  closeButtonPressed: {
    opacity: 0.7,
  },
  closeButtonText: {
    color: colors.closeButton,
  },
  content: {
    marginBottom: 16,
  },
  disabledButton: {
    backgroundColor: colors.disabledButton,
    borderColor: colors.disabledButton,
  },
  disabledButtonText: {
    color: colors.disabledButtonText,
  },
  header: {
    alignItems: "flex-start",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  overlay: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  primaryButton: {
    backgroundColor: colors.primaryButton,
  },
  primaryButtonText: {
    color: colors.primaryButtonText,
  },
  secondaryButton: {
    backgroundColor: colors.secondaryButton,
    borderColor: colors.primaryButton,
    borderWidth: 1,
  },
  secondaryButtonText: {
    color: colors.secondaryButtonText,
  },
  title: {
    color: colors.title,
    flex: 1,
    fontSize: 18,
    fontWeight: "600",
    marginRight: 8,
  },
  titleSpacer: {
    flex: 1,
  },
});

export default Modal;
