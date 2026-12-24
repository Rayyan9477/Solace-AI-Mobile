/**
 * ArticleCardV2 — Editorial article card for Home v2 (screen 20).
 * Gradient thumbnail + bracket category chip + title + meta row.
 *
 * @phase Sprint 5: prototype-v4.2 organisms
 */

import React from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";

export type ArticleThumbnailGradient = "sage" | "aurora" | "peach" | "lavender";

export interface ArticleCardV2Props {
  title: string;
  category?: string;
  readMinutes: number;
  /** What kind of practice it is, as a picture. */
  iconName?: string;
  thumbnailGradient?: ArticleThumbnailGradient;
  onPress: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function ArticleCardV2({
  title,
  category,
  readMinutes,
  thumbnailGradient = "sage",
  iconName = "wind",
  onPress,
  testID,
  style,
}: ArticleCardV2Props): React.ReactElement {
  const { palette, typography } = useTheme();

  const [colorA, colorB] = GRADIENT_STOPS[thumbnailGradient](palette);

  const a11yLabel = `${title}, ${readMinutes} minutes`;

  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="link"
      accessibilityLabel={a11yLabel}
      style={[styles.container, style]}
    >
      <LinearGradient
        colors={[colorA, colorB]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
        testID={testID ? `${testID}-thumbnail` : undefined}
      >
        <View style={styles.top}>
          <View style={[styles.icon, { backgroundColor: palette.midnight[950] }]}>
            <AppIcon name={iconName} size={22} color={colorA} />
          </View>
          <Text style={[styles.meta, { color: palette.midnight[950], fontFamily: typography.fontFamily.sansSemibold }]}>
            {`${readMinutes} min`}
          </Text>
        </View>
        <View>
          {category ? (
            <Text style={[styles.meta, { color: palette.midnight[950], fontFamily: typography.fontFamily.sansMedium }]}>
              {category}
            </Text>
          ) : null}
          <Text
            style={[styles.title, { color: palette.midnight[950], fontFamily: typography.fontFamily.display }]}
            numberOfLines={2}
          >
            {title}
          </Text>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const GRADIENT_STOPS: Record<
  ArticleThumbnailGradient,
  (p: any) => [string, string]
> = {
  sage: (p) => [p.sage[300], p.aurora[300]],
  peach: (p) => [p.peach[300], p.peach[500]],
  lavender: (p) => [p.lavender[300], p.lavender[500]],
  aurora: (p) => [p.aurora[300], p.aurora[500]],
};

const styles = StyleSheet.create({
  card: { borderRadius: shape.card, flex: 1, justifyContent: "space-between", minHeight: 168, padding: 16 },
  container: { marginRight: 12, width: 220 },
  icon: { alignItems: "center", borderRadius: shape.tile, height: 44, justifyContent: "center", width: 44 },
  meta: { fontSize: 14, lineHeight: 20 },
  title: { fontSize: 20, lineHeight: 26 },
  top: { alignItems: "flex-start", flexDirection: "row", justifyContent: "space-between" },
});

export default ArticleCardV2;
