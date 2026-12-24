/** The menu beside the page on wide windows. */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import type { NavigationProp } from "@react-navigation/native";
import Icon from "react-native-vector-icons/Ionicons";

import { RAIL_WIDTH, useIsShortWindow } from "../../shared/layout/layout";
import { shape } from "../../shared/theme/shape";
import { useTheme } from "../../shared/theme/useTheme";
import type { MainTabParamList, RootStackParamList } from "../../shared/types/navigation";
import { pressTab, TABS } from "./tabs";

type Root = Pick<NavigationProp<RootStackParamList>, "navigate">;

interface RailItemProps {
  id: string;
  label: string;
  icon: string;
  selected?: boolean;
  tone?: "default" | "support";
  onPress: () => void;
}

function RailItem({
  id,
  label,
  icon,
  selected = false,
  tone = "default",
  onPress,
}: RailItemProps): React.ReactElement {
  const { palette, typography } = useTheme();
  // Sideways on a phone, all of it has to fit without its words.
  const isShort = useIsShortWindow();
  const isSupport = tone === "support";
  const color = isSupport ? palette.peach[300] : palette.warm[100];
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
        style={[
          styles.icon,
          selected && { backgroundColor: palette.aurora[300] },
          isSupport && { borderColor: `${palette.peach[300]}80`, borderWidth: 1 },
        ]}
      >
        <Icon
          name={selected ? icon : `${icon}-outline`}
          size={22}
          color={selected ? palette.midnight[950] : color}
        />
      </View>
      {isShort ? null : (
        <Text
          style={[
            styles.label,
            {
              color: selected ? palette.warm[50] : color,
              fontFamily: selected
                ? typography.fontFamily.sansSemibold
                : typography.fontFamily.sansMedium,
            },
          ]}
        >
          {label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

/** Pages of their own on a wide window, though not among the five of a phone. */
export type RailPage = "sleep" | "mindful" | "search";
const PAGES: Readonly<Record<RailPage, { label: string; icon: string; open: (root: Root) => void }>> = {
  sleep: {
    icon: "moon",
    label: "Sleep",
    open: (root) => root.navigate("SleepModal", { screen: "SleepDashboard" }, { pop: true }),
  },
  mindful: {
    icon: "leaf",
    label: "Mindful",
    open: (root) => root.navigate("MindfulModal", { screen: "MindfulnessLibrary" }, { pop: true }),
  },
  search: {
    icon: "search",
    label: "Search",
    open: (root) => root.navigate("SearchModal", { screen: "SearchResults" }, { pop: true }),
  },
};

export function Rail({
  current,
  onTab,
  root,
}: {
  /** The name of a tab, or one of the pages. */
  current?: string;
  onTab: (name: keyof MainTabParamList) => void;
  root: Root | undefined;
}): React.ReactElement {
  const { palette } = useTheme();
  const isShort = useIsShortWindow();
  return (
    <View
      role="navigation"
      aria-label="Main"
      testID="navigation-rail"
      style={[styles.rail, isShort && styles.shortRail, { backgroundColor: palette.midnight[900] }]}
    >
      <ScrollView
        contentContainerStyle={[styles.items, isShort && styles.shortItems]}
        showsVerticalScrollIndicator={false}
      >
        {Object.entries(TABS).map(([name, tab]) => (
          <RailItem
            key={name}
            id={tab.label.toLowerCase()}
            {...tab}
            selected={current === name}
            onPress={() => onTab(name as keyof MainTabParamList)}
          />
        ))}
        {isShort ? null : <View style={[styles.divider, { backgroundColor: palette.midnight[600] }]} />}
        {Object.entries(PAGES).map(([id, { icon, label, open }]) => (
          <RailItem
            key={id}
            id={id}
            icon={icon}
            label={label}
            selected={current === id}
            onPress={() => root && open(root)}
          />
        ))}
      </ScrollView>
      <RailItem
        id="support"
        label="Get help"
        icon="call"
        tone="support"
        onPress={() => root?.navigate("CrisisModal", { screen: "CrisisSupport" }, { pop: true })}
      />
    </View>
  );
}

/** For the five main sections, whose navigator knows which one is open. */
export function NavigationRail({ state, navigation }: BottomTabBarProps): React.ReactElement {
  const current = state.routes[state.index]?.name;
  return (
    <Rail
      current={current}
      root={navigation.getParent<NavigationProp<RootStackParamList>>()}
      onTab={(name) => {
        const route = state.routes.find((one) => one.name === name);
        if (route) pressTab(navigation, route, name === current);
      }}
    />
  );
}

const styles = StyleSheet.create({
  divider: { height: 1, marginVertical: 4, width: 32 },
  icon: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 36,
    justifyContent: "center",
    width: 60,
  },
  item: { alignItems: "center", gap: 4, minHeight: 44, width: RAIL_WIDTH },
  items: { alignItems: "center", gap: 14, paddingBottom: 12 },
  label: { fontSize: 13, lineHeight: 17 },
  rail: {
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
