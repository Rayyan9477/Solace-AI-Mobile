/**
 * A few quiet words over a heading or a group: a date, what a card is about.
 * Plain words, as they are written. The name is from when they stood in
 * brackets.
 */

import React from "react";
import { StyleSheet, Text, type StyleProp, type TextStyle } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";

export type BracketLabelVariant = "default" | "muted" | "sage" | "peach" | "aurora";

export interface BracketLabelProps {
  children: string;
  /** Color accent (maps to theme.colors / palette). Defaults to `muted`. */
  variant?: BracketLabelVariant;
  /** Optional style override (rarely needed — prefer variant) */
  style?: StyleProp<TextStyle>;
  /** Where nothing larger says what the page is. */
  isHeading?: boolean;
}

export function BracketLabel({
  children,
  variant = "muted",
  style,
  isHeading = false,
}: BracketLabelProps): React.ReactElement {
  const { palette, typography } = useTheme();

  const color = COLOR_FOR_VARIANT[variant](palette);

  return (
    <Text
      accessibilityRole={isHeading ? "header" : "text"}
      style={[
        styles.base,
        {
          color,
          fontFamily: typography.fontFamily.sansMedium,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const COLOR_FOR_VARIANT: Readonly<
  Record<BracketLabelVariant, (palette: any) => string>
> = {
  default: (p) => p.warm[200],
  muted: (p) => p.warm[400],
  sage: (p) => p.sage[300],
  peach: (p) => p.peach[300],
  aurora: (p) => p.aurora[300],
};

const styles = StyleSheet.create({
  base: {
    fontSize: 15,
    lineHeight: 21,
  },
});
