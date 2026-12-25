/**
 * TypingIndicator Component
 * @description Animated typing indicator for chat interfaces
 * @task Task 2.7.2: TypingIndicator Component
 * @phase Phase 3C: Refactored to use theme tokens
 *
 * Features:
 * - Animated bouncing dots
 * - Text with custom message
 * - Combined dots and text variant
 * - Avatar display
 * - Multiple size options
 * - Full accessibility support
 * - Dark mode first design
 */

import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  Image,
  Animated,
  StyleSheet,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";

import type { TypingIndicatorProps } from "./TypingIndicator.types";
import { sizeSpecs, getTypingText } from "./TypingIndicator.types";
import { useTheme } from "../../../theme/useTheme";
import { useReducedMotion } from "../../../hooks/useReducedMotion";
import { shape } from "@/shared/theme/shape";

/** The colors of the theme in use. */
function useColors() {
  const { palette } = useTheme();
  return {
    background: palette.midnight[700],
    dot: palette.sage[300],
    text: palette.warm[400],
    avatarBg: palette.sage[300],
    avatarText: palette.midnight[950],
  };
}

/**
 * Avatar Component
 */
interface AvatarProps {
  uri?: string;
  size: number;
  testID?: string;
}

function Avatar({ uri, size, testID }: AvatarProps) {
  const colors = useColors();
  return (
    <View testID={testID} style={[styles.avatar, { width: size, height: size }]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={[styles.avatarImage, { backgroundColor: colors.avatarBg, width: size, height: size, borderRadius: size / 2 }]}
        />
      ) : (
        <View
          style={[
            styles.avatarPlaceholder,
            { backgroundColor: colors.avatarBg, width: size, height: size, borderRadius: size / 2 },
          ]}
        >
          <Icon name="hardware-chip-outline" size={size * 0.5} color={colors.avatarText} />
        </View>
      )}
    </View>
  );
}

/**
 * Animated Dot Component
 */
interface AnimatedDotProps {
  size: number;
  delay: number;
  duration: number;
  reduceMotion: boolean;
  testID?: string;
}

function AnimatedDot({ size, delay, duration, reduceMotion, testID }: AnimatedDotProps) {
  const colors = useColors();
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      // Keep the value at 0 (static dot) — do not start the loop
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(animatedValue, {
          toValue: 1,
          duration: duration / 2,
          useNativeDriver: true,
        }),
        Animated.timing(animatedValue, {
          toValue: 0,
          duration: duration / 2,
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [animatedValue, delay, duration, reduceMotion]);

  const translateY = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -size / 2],
  });

  const opacity = animatedValue.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.4, 1, 0.4],
  });

  return (
    <Animated.View
      testID={testID}
      style={[
        { backgroundColor: colors.dot },
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          transform: [{ translateY }],
          opacity,
        },
      ]}
    />
  );
}

/**
 * Dots Container Component
 */
interface DotsContainerProps {
  dotCount: number;
  dotSize: number;
  spacing: number;
  duration: number;
  reduceMotion: boolean;
  testID?: string;
}

function DotsContainer({
  dotCount,
  dotSize,
  spacing,
  duration,
  reduceMotion,
  testID,
}: DotsContainerProps) {
  const dots = Array.from({ length: dotCount }, (_, index) => index);
  const delayPerDot = duration / dotCount;

  return (
    <View testID={testID} style={[styles.dotsContainer, { gap: spacing }]}>
      {dots.map((index) => (
        <AnimatedDot
          key={index}
          size={dotSize}
          delay={index * delayPerDot}
          duration={duration}
          reduceMotion={reduceMotion}
          testID={`${testID?.replace("-dots", "")}-dot-${index}`}
        />
      ))}
    </View>
  );
}

/**
 * TypingIndicator Component
 *
 * @example
 * ```tsx
 * // Basic usage
 * <TypingIndicator isTyping />
 *
 * // With custom text
 * <TypingIndicator
 *   isTyping
 *   text="Dr. Freud is thinking..."
 *   showAvatar
 * />
 *
 * // Dots only
 * <TypingIndicator
 *   isTyping
 *   variant="dots"
 *   size="lg"
 * />
 * ```
 */
export function TypingIndicator({
  isTyping = true,
  variant = "combined",
  size = "md",
  text,
  typingUserName,
  avatar,
  showAvatar = true,
  animationDuration = 600,
  dotCount = 3,
  testID,
  accessibilityLabel,
  style,
}: TypingIndicatorProps): React.ReactElement | null {
  const reduceMotion = useReducedMotion();
  const colors = useColors();

  // Don't render if not typing
  if (!isTyping) {
    return null;
  }

  const specs = sizeSpecs[size];
  const displayText = text || getTypingText(typingUserName);

  const showDots = variant === "dots" || variant === "combined";
  const showText = variant === "text" || variant === "combined";

  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel || "Typing indicator"}
      accessibilityLiveRegion="polite"
      accessibilityRole="text"
      style={[styles.container, style]}
    >
      {/* Avatar */}
      {showAvatar && (
        <Avatar
          uri={avatar}
          size={specs.avatarSize}
          testID={`${testID}-avatar`}
        />
      )}

      {/* Content */}
      <View style={styles.contentContainer}>
        <View style={[styles.bubbleContainer, { backgroundColor: colors.background }]}>
          {/* Text */}
          {showText && (
            <Text
              testID={`${testID}-text`}
              style={[styles.text, { color: colors.text, fontSize: specs.fontSize }]}
            >
              {displayText}
            </Text>
          )}

          {/* Dots */}
          {showDots && (
            <DotsContainer
              dotCount={dotCount}
              dotSize={specs.dotSize}
              spacing={specs.spacing}
              duration={animationDuration}
              reduceMotion={reduceMotion}
              testID={`${testID}-dots`}
            />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    marginRight: 8,
  },
  avatarImage: {},
  avatarPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {},
  bubbleContainer: {
    alignItems: "center",
    borderBottomLeftRadius: 4,
    borderRadius: shape.field,
    flexDirection: "row",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  container: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    marginHorizontal: 8,
    marginVertical: 8,
  },
  contentContainer: {
    flexShrink: 1,
  },
  dotsContainer: {
    alignItems: "center",
    flexDirection: "row",
    marginLeft: 8,
  },
  text: {
    fontFamily: "Inter_400Regular",
  },
});

export default TypingIndicator;
