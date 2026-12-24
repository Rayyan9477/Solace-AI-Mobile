/** Main navigation on wide windows: every part of the app, always in reach. */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import type { NavigationProp } from "@react-navigation/native";

import { AppIcon } from "../../shared/components/atoms/display/AppIcon";
import { RAIL_WIDTH, useIsShortWindow } from "../../shared/layout/layout";
import { useTheme } from "../../shared/theme/useTheme";
import type { RootStackParamList } from "../../shared/types/navigation";

interface RailItemProps {
  id: string;
  label: string;
  iconName: string;
  selected?: boolean;
  tone?: "default" | "support";
  onPress: () => void;
}

function RailItem({
  id,
  label,
  iconName,
  selected = false,
  tone = "default",
  onPress,
}: RailItemProps): React.ReactElement {
  const { palette, typography } = useTheme();
  // Sideways on a phone, all of it has to fit without its words.
  const isShort = useIsShortWindow();
  const color = selected
    ? palette.midnight[950]
    : tone === "support"
      ? palette.peach[300]
      : palette.warm[200];
  return (
    <TouchableOpacity
      testID={`rail-${id}`}
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={label}
      aria-current={selected ? "page" : undefined}
      style={[styles.item, isShort && styles.shortItem]}
    >
      <View
        style={[styles.icon, selected && { backgroundColor: palette.aurora[300] }]}
      >
        <AppIcon name={iconName} size={22} color={color} />
      </View>
      {isShort ? null : <Text
        style={[
          styles.label,
          {
            color: selected ? palette.warm[50] : palette.warm[400],
            fontFamily: typography.fontFamily.sansMedium,
          },
        ]}
      >
        {label}
      </Text>}
    </TouchableOpacity>
  );
}

const TABS: Record<string, { label: string; iconName: string }> = {
  DashboardTab: { label: "Home", iconName: "home" },
  MoodTab: { label: "Mood", iconName: "heart" },
  ChatTab: { label: "Chat", iconName: "message-circle" },
  JournalTab: { label: "Journal", iconName: "book" },
  ProfileTab: { label: "Profile", iconName: "user" },
};

export function NavigationRail({
  state,
  navigation,
}: BottomTabBarProps): React.ReactElement {
  const { palette } = useTheme();
  const isShort = useIsShortWindow();
  const root = navigation.getParent<NavigationProp<RootStackParamList>>();

  return (
    <View
      role="navigation"
      aria-label="Main"
      testID="navigation-rail"
      style={[
        styles.rail,
        isShort && styles.shortRail,
        { backgroundColor: palette.midnight[900], borderColor: palette.midnight[700] },
      ]}
    >
      <ScrollView
        contentContainerStyle={[styles.items, isShort && styles.shortItems]}
        showsVerticalScrollIndicator={false}
      >
        {state.routes.map((route, index) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const selected = index === state.index;
          return (
            <RailItem
              key={route.key}
              id={tab.label.toLowerCase()}
              {...tab}
              selected={selected}
              onPress={() => {
                const event = navigation.emit({
                  canPreventDefault: true,
                  target: route.key,
                  type: "tabPress",
                });
                // Pressing the current tab goes to its first screen: the stack
                // inside does that itself when it hears `tabPress`.
                if (!selected && !event.defaultPrevented) navigation.navigate(route.name);
              }}
            />
          );
        })}
        {isShort ? null : (
          <View style={[styles.divider, { backgroundColor: palette.midnight[700] }]} />
        )}
        <RailItem
          id="sleep"
          label="Sleep"
          iconName="moon"
          onPress={() => root?.navigate("SleepModal", { screen: "SleepDashboard" })}
        />
        <RailItem
          id="mindful"
          label="Mindful"
          iconName="wind"
          onPress={() =>
            root?.navigate("MindfulModal", { screen: "MindfulnessLibrary" })
          }
        />
        <RailItem
          id="search"
          label="Search"
          iconName="search"
          onPress={() =>
            root?.navigate("SearchModal", { screen: "SearchResults" })
          }
        />
      </ScrollView>
      <RailItem
        id="support"
        label="Get help"
        iconName="phone"
        tone="support"
        onPress={() => root?.navigate("CrisisModal", { screen: "CrisisSupport" })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { height: 1, marginVertical: 8, width: 32 },
  icon: {
    alignItems: "center",
    borderRadius: 16,
    height: 40,
    justifyContent: "center",
    width: 48,
  },
  item: { alignItems: "center", gap: 4, minHeight: 44, width: RAIL_WIDTH },
  items: { alignItems: "center", gap: 12, paddingBottom: 12 },
  label: { fontSize: 11 },
  rail: {
    borderRightWidth: 1,
    bottom: 0,
    left: 0,
    paddingVertical: 20,
    position: "absolute",
    top: 0,
    width: RAIL_WIDTH,
  },
  shortItem: { gap: 0, minHeight: 41 },
  shortItems: { gap: 0, paddingBottom: 0 },
  shortRail: { paddingVertical: 2 },
});
