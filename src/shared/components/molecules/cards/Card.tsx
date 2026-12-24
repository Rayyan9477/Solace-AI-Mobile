/**
 * Card Component
 * @description Versatile container component with multiple variants
 * @task Task 2.4.1: Card Component (Sprint 2.4 - Molecules Content)
 * @phase Phase 3C: Refactored to use theme tokens
 *
 * Features:
 * - Multiple visual variants (elevated, filled, outlined)
 * - Three sizes (sm, md, lg)
 * - Pressable support with press feedback
 * - Selected/active state
 * - Disabled state
 * - Header and footer slots
 * - Full accessibility support
 */

import React, { useMemo } from "react";
import {
  View,
  Pressable,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import type {
  CardProps,
  CardVariant,
  CardSize,
} from "./Card.types";
import { palette, applyShadow } from "../../../theme";
import { a11yState } from "@/shared/utils/a11y";

/**
 * Color tokens from theme
 */
const colors = {
  // Background
  backgroundElevated: palette.midnight[950],
  backgroundFilled: palette.midnight[950],
  backgroundOutlined: "transparent",

  // Border
  borderOutlined: palette.midnight[600],
  borderSelected: palette.indigo[400],

  // States
  pressedOverlay: `${palette.warm[50]}${palette.alpha[5]}`,
};

/**
 * Size configurations
 */
const sizeConfig: Record<
  CardSize,
  { padding: number; borderRadius: number }
> = {
  sm: { padding: 12, borderRadius: 8 },
  md: { padding: 16, borderRadius: 12 },
  lg: { padding: 20, borderRadius: 16 },
};

/**
 * Shadow configuration for elevated variant
 */
const elevatedShadow = applyShadow("md");

/**
 * Card Component
 *
 * @example
 * ```tsx
 * // Basic card
 * <Card>
 *   <Text>Card content</Text>
 * </Card>
 *
 * // Pressable card with header
 * <Card
 *   variant="outlined"
 *   pressable
 *   onPress={handlePress}
 *   header={<Text>Card Title</Text>}
 * >
 *   <Text>Card body content</Text>
 * </Card>
 *
 * // Selected card with footer
 * <Card
 *   variant="elevated"
 *   selected
 *   footer={<Button label="Action" onPress={handleAction} />}
 * >
 *   <Text>Selectable content</Text>
 * </Card>
 * ```
 */
export function Card({
  variant = "elevated",
  size = "md",
  pressable = false,
  onPress,
  onLongPress,
  selected = false,
  disabled = false,
  children,
  header,
  footer,
  testID,
  accessibilityLabel,
  style,
  contentStyle,
}: CardProps): React.ReactElement {
  const config = sizeConfig[size];

  // Compute container styles based on variant and state
  const containerStyle = useMemo((): ViewStyle => {
    const baseStyle: ViewStyle = {
      borderRadius: config.borderRadius,
      overflow: "hidden",
    };

    // Apply variant styles
    switch (variant) {
      case "filled":
        baseStyle.backgroundColor = colors.backgroundFilled;
        break;
      case "outlined":
        baseStyle.backgroundColor = colors.backgroundOutlined;
        baseStyle.borderWidth = 1;
        baseStyle.borderColor = colors.borderOutlined;
        break;
      case "elevated":
      default:
        baseStyle.backgroundColor = colors.backgroundElevated;
        Object.assign(baseStyle, elevatedShadow);
        break;
    }

    // Apply selected state
    if (selected) {
      baseStyle.borderWidth = 2;
      baseStyle.borderColor = colors.borderSelected;
    }

    // Apply disabled state
    if (disabled) {
      baseStyle.opacity = 0.5;
    }

    return baseStyle;
  }, [variant, config, selected, disabled]);

  // Compute content styles
  const computedContentStyle = useMemo((): ViewStyle => ({
    padding: config.padding,
  }), [config.padding]);

  // Handle press
  const handlePress = () => {
    if (!disabled && onPress) {
      onPress();
    }
  };

  // Handle long press
  const handleLongPress = () => {
    if (!disabled && onLongPress) {
      onLongPress();
    }
  };

  // Spring animation for press feedback
  const scale = useSharedValue(1);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (!disabled) {
      scale.value = withSpring(0.95, { damping: 15, stiffness: 150 });
    }
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 150 });
  };

  // Render content
  const renderContent = () => (
    <>
      {header && (
        <View style={styles.header}>
          {header}
        </View>
      )}
      <View style={[computedContentStyle, contentStyle]}>
        {children}
      </View>
      {footer && (
        <View style={styles.footer}>
          {footer}
        </View>
      )}
    </>
  );

  // Render as Pressable if pressable
  if (pressable) {
    return (
      <Animated.View style={[animatedCardStyle, style]}>
        <Pressable
          testID={testID}
          onPress={handlePress}
          onLongPress={handleLongPress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          {...a11yState({
            disabled,
            selected,
          }, "button")}
          style={({ pressed }) => [
            containerStyle,
            pressed && !disabled && styles.pressed,
          ]}
        >
          {renderContent()}
        </Pressable>
      </Animated.View>
    );
  }

  // Render as View if not pressable
  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={[containerStyle, style]}
    >
      {renderContent()}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    borderTopColor: `${palette.warm[50]}${palette.alpha[10]}`,
    borderTopWidth: 1,
  },
  header: {
    borderBottomColor: `${palette.warm[50]}${palette.alpha[10]}`,
    borderBottomWidth: 1,
  },
  pressed: {
    backgroundColor: colors.pressedOverlay,
    opacity: 0.9,
  },
});

export default Card;
