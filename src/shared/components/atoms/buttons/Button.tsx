/**
 * Button Component
 * @description Accessible button with multiple variants and sizes
 * @task Task 2.1.1: Button Component
 * @phase Phase 3C: Refactored to use theme tokens
 *
 * Features:
 * - 6 visual variants (primary, secondary, outline, ghost, crisis, link)
 * - 3 sizes (sm, md, lg) with 44pt minimum touch target
 * - Loading and disabled states
 * - Left/right icon support
 * - Animated press feedback
 * - Full accessibility support
 */

import React, { useMemo, useState } from "react";
import {
  Animated,
  Pressable,
  Text,
  ActivityIndicator,
  View,
  StyleSheet,
  type ViewStyle,
  type TextStyle,
} from "react-native";
import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { nativeDriver } from "@/shared/motion";
import type {
  ButtonProps,
  ButtonVariant,
  ButtonSize,
  SizeSpec,
  VariantColors,
} from "./Button.types";
import { shadows } from "../../../theme";
import { useTheme, type Theme } from "../../../theme/useTheme";
import { useHaptic } from "../../../hooks/useHaptic";
import { a11yState } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

/**
 * Size specifications
 */
const sizeSpecs: Record<ButtonSize, SizeSpec> = {
  sm: { height: 36, paddingHorizontal: 12, fontSize: 15 },
  md: { height: 44, paddingHorizontal: 16, fontSize: 16 },
  lg: { height: 52, paddingHorizontal: 24, fontSize: 18 },
};

/**
 * Variant color configurations (dark mode first)
 * Uses theme tokens for consistency
 */
const variantColors = (palette: Theme["palette"]): Record<ButtonVariant, VariantColors> => ({
  primary: {
    background: palette.sage[300],
    text: palette.midnight[950],
    border: "transparent",
    pressedBackground: palette.sage[500],
    disabledBackground: palette.midnight[700],
    disabledText: palette.warm[200],
  },
  secondary: {
    background: palette.warm[100],
    text: palette.midnight[950],
    border: "transparent",
    pressedBackground: palette.warm[200],
    disabledBackground: palette.midnight[700],
    disabledText: palette.warm[200],
  },
  outline: {
    background: "transparent",
    text: palette.warm[100],
    border: palette.warm[500],
    pressedBackground: `${palette.warm[500]}${palette.alpha[10]}`,
    disabledBackground: "transparent",
    disabledText: palette.warm[200],
  },
  ghost: {
    background: "transparent",
    text: palette.warm[100],
    border: "transparent",
    pressedBackground: `${palette.warm[500]}${palette.alpha[10]}`,
    disabledBackground: "transparent",
    disabledText: palette.warm[200],
  },
  crisis: {
    background: palette.red[500],
    text: palette.warm[50],
    border: palette.red[600],
    pressedBackground: palette.red[600],
    disabledBackground: palette.midnight[700],
    disabledText: palette.warm[200],
  },
  link: {
    background: "transparent",
    text: palette.blue[500],
    border: "transparent",
    pressedBackground: "transparent",
    disabledBackground: "transparent",
    disabledText: palette.warm[200],
  },
});

/**
 * Button Component
 *
 * @example
 * ```tsx
 * // Primary button
 * <Button label="Submit" onPress={handleSubmit} />
 *
 * // Crisis button with icon
 * <Button
 *   label="Get Help Now"
 *   variant="crisis"
 *   leftIcon={<PhoneIcon />}
 *   onPress={handleCrisis}
 * />
 *
 * // Loading state
 * <Button label="Saving..." loading onPress={handleSave} />
 * ```
 */
export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  testID,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState: externalA11yState,
  style,
  labelStyle,
}: ButtonProps): React.ReactElement {
  const isDisabled = disabled || loading;
  const sizeSpec = sizeSpecs[size];
  const { palette } = useTheme();
  const colors = useMemo(() => variantColors(palette)[variant], [palette, variant]);
  const haptic = useHaptic();

  // Compute button styles
  const buttonStyle = useMemo((): ViewStyle => {
    const baseStyle: ViewStyle = {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      minHeight: Math.max(sizeSpec.height, 44),
      paddingHorizontal: sizeSpec.paddingHorizontal,
      borderRadius: shape.pill,
      backgroundColor: isDisabled
        ? colors.disabledBackground
        : colors.background,
      borderWidth: colors.border !== "transparent" ? 1 : 0,
      borderColor: colors.border,
    };

    // Full width
    if (fullWidth) {
      baseStyle.width = "100%";
    }

    // Crisis variant gets shadow
    if (variant === "crisis" && !isDisabled) {
      Object.assign(baseStyle, shadows.md, {
        shadowColor: palette.red[500],
      });
    }

    return baseStyle;
  }, [
    sizeSpec,
    colors,
    isDisabled,
    fullWidth,
    variant,
    palette,
  ]);

  // Compute label styles
  const computedLabelStyle = useMemo((): TextStyle => {
    const baseStyle: TextStyle = {
      fontFamily: "Inter_600SemiBold",
      fontSize: sizeSpec.fontSize,
      color: isDisabled ? colors.disabledText : colors.text,
      textAlign: "center",
    };

    // Link variant gets underline
    if (variant === "link") {
      baseStyle.textDecorationLine = "underline";
    }

    return baseStyle;
  }, [sizeSpec, colors, isDisabled, variant]);

  // Spring animation for press feedback
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const animatedStyle = { transform: [{ scale }] };

  const springTo = (toValue: number) => {
    if (reducedMotion) {
      scale.setValue(toValue);
      return;
    }
    Animated.spring(scale, {
      toValue,
      damping: 15,
      stiffness: 150,
      mass: 4,
      useNativeDriver: nativeDriver,
    }).start();
  };

  const handlePressIn = () => {
    if (!isDisabled) springTo(0.95);
  };

  const handlePressOut = () => springTo(1);

  // Pressed background color handler (color change stays on Pressable, scale moves to Animated.View)
  const getPressedBackgroundStyle = (pressed: boolean): ViewStyle => {
    if (pressed && !isDisabled) {
      return { backgroundColor: colors.pressedBackground };
    }
    return {};
  };

  return (
    <Pressable
      testID={testID}
      onPress={isDisabled ? undefined : () => { haptic.light(); onPress?.(); }}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityHint={accessibilityHint}
      {...a11yState({
        disabled: isDisabled,
        busy: loading,
        ...externalA11yState,
      }, "button")}
      style={({ pressed }) => [
        buttonStyle,
        getPressedBackgroundStyle(pressed),
        style,
        // Last: a colour of its own must not make it look usable.
        isDisabled && { backgroundColor: colors.disabledBackground },
      ]}
    >
      <Animated.View style={[styles.animatedContent, animatedStyle]}>
        {loading ? (
          <ActivityIndicator
            testID={testID ? `${testID}-indicator` : undefined}
            size="small"
            color={colors.text}
          />
        ) : (
          <>
            {leftIcon && (
              <View style={styles.iconLeft}>{leftIcon}</View>
            )}
            <Text
              style={[
                computedLabelStyle,
                labelStyle,
                isDisabled && { color: colors.disabledText },
              ]}
              numberOfLines={2}
            >
              {label}
            </Text>
            {rightIcon && (
              <View style={styles.iconRight}>{rightIcon}</View>
            )}
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  animatedContent: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  iconLeft: {
    marginRight: 8,
  },
  iconRight: {
    marginLeft: 8,
  },
});

export default Button;
