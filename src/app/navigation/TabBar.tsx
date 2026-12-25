/**
 * The five main sections on a phone: a rounded bar that seems to float, with a
 * word under every icon and a light patch behind the current one.
 */
import React from "react";
import { Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/Ionicons";

import { shape } from "../../shared/theme/shape";
import { useTheme } from "../../shared/theme/useTheme";
import { a11yState } from "../../shared/utils/a11y";
import { pressTab, TABS } from "./tabs";

/** Screens that take the whole phone, without the bar. */
const FULLSCREEN_ROUTES = new Set([
  "ActiveChat",
  "CreateJournalEntry",
  "EditJournalEntry",
  "JournalEntryDetail",
  "MoodSelector",
  "MoodCalendar",
  "MoodInsights",
]);

export function TabBar({ state, navigation }: BottomTabBarProps): React.ReactElement | null {
  const { palette, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const current = state.routes[state.index];
  if (current && FULLSCREEN_ROUTES.has(getFocusedRouteNameFromRoute(current) ?? "")) return null;

  return (
    <View
      style={[
        styles.place,
        { backgroundColor: palette.midnight[950], paddingBottom: Math.max(insets.bottom, 12) },
      ]}
    >
      {/* The page fades out under the bar, and is not cut off by a line. */}
      <LinearGradient
        colors={[`${palette.midnight[950]}00`, palette.midnight[950]]}
        style={styles.fade}
        pointerEvents="none"
      />
      <View
        testID="tab-bar"
        accessibilityRole="tablist"
        accessibilityLabel="Main"
        style={[
          styles.bar,
          { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
        ]}
      >
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const selected = index === state.index;
          const color = selected ? palette.warm[50] : palette.warm[200];
          return (
            <TouchableOpacity
              key={route.key}
              testID={`tab-${tab.label.toLowerCase()}`}
              onPress={() => pressTab(navigation, route, selected)}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              {...a11yState({ selected }, "tab")}
              style={styles.tab}
            >
              <View style={[styles.patch, selected && { backgroundColor: palette.aurora[300] }]}>
                {/* Filled or drawn: the current one shows without its color too. */}
                <Icon
                  name={selected ? tab.icon : `${tab.icon}-outline`}
                  size={22}
                  color={selected ? palette.midnight[950] : color}
                />
              </View>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
                style={{
                  color,
                  fontFamily: selected
                    ? typography.fontFamily.sansSemibold
                    : typography.fontFamily.sansMedium,
                  fontSize: 12,
                  lineHeight: 16,
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignSelf: "center",
    borderRadius: shape.pill,
    borderWidth: 1,
    flexDirection: "row",
    height: 68,
    maxWidth: 520,
    paddingHorizontal: 8,
    width: "100%",
    ...Platform.select({
      default: { elevation: 8, shadowColor: "#000", shadowOffset: { height: 8, width: 0 }, shadowOpacity: 0.35, shadowRadius: 20 },
      web: { boxShadow: "0 8px 24px rgba(0, 0, 0, 0.4)" } as object,
    }),
  },
  // No higher than the space under the last button of a page.
  fade: { height: 16, left: 0, position: "absolute", right: 0, top: -16 },
  patch: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 32,
    justifyContent: "center",
    width: 52,
  },
  place: { paddingHorizontal: 12 },
  tab: { alignItems: "center", flex: 1, gap: 2, justifyContent: "center", minWidth: 0 },
});
