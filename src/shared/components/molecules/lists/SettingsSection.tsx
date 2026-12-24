/**
 * SettingsSection — a group of settings: a heading in words, and under it a card
 * with its rows, a fine line between them.
 */

import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { AuroraHairline } from "@/shared/components/primitives/AuroraHairline";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { SUBHEADING } from "@/shared/utils/a11y";

export interface SettingsSectionProps {
  /** The group in words, e.g. "Account". */
  title: string;
  children: React.ReactNode;
  testID?: string;
}

export function SettingsSection({
  title,
  children,
  testID,
}: SettingsSectionProps): React.ReactElement | null {
  const { palette, typography } = useTheme();

  // Intersperse hairlines between child rows
  const childArray = React.Children.toArray(children);
  if (childArray.length === 0) return null;
  const childrenWithDividers = childArray.reduce<React.ReactNode[]>(
    (acc, child, idx) => {
      acc.push(child);
      if (idx < childArray.length - 1) {
        acc.push(<AuroraHairline key={`hairline-${idx}`} inset={16} />);
      }
      return acc;
    },
    [],
  );

  return (
    <View
      testID={testID}
      role="group"
      accessibilityLabel={title}
      style={styles.group}
    >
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
      <View style={[styles.card, { backgroundColor: palette.midnight[800] }]}>
        {childrenWithDividers}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: shape.card, overflow: "hidden", paddingVertical: 4 },
  group: { gap: 12 },
  title: { fontSize: 22, lineHeight: 28 },
});

export default SettingsSection;
