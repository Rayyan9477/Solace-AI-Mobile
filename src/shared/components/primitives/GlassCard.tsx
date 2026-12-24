/**
 * A card: a surface a little lighter than the page. Plain on purpose. See-through
 * and blurred is for what floats over the page, not for what one reads, and a
 * blur behind every card makes weak phones slow.
 */
import React from "react";
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";

import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";

export type GlassVariant = "default" | "strong";

export interface GlassCardProps
  extends Pick<ViewProps, "pointerEvents" | "accessibilityLabel" | "accessibilityRole" | "accessible"> {
  children?: React.ReactNode;
  /** "strong" stands out from the other cards of a page. */
  variant?: GlassVariant;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function GlassCard({
  children,
  variant = "default",
  radius = shape.card,
  style,
  ...rest
}: GlassCardProps): React.ReactElement {
  const { palette } = useTheme();
  return (
    <View
      {...rest}
      style={[
        styles.card,
        {
          backgroundColor: palette.midnight[variant === "strong" ? 700 : 800],
          borderRadius: radius,
        },
        style,
      ]}
    >
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: "hidden" },
  content: { position: "relative", zIndex: 1 },
});
