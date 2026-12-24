/**
 * The five main sections: a tab bar at the bottom on phones, a rail on the left
 * on wide windows.
 */
import React from "react";
import { Platform, TouchableOpacity, useWindowDimensions } from "react-native";
import {
  BottomTabBar,
  createBottomTabNavigator,
  type BottomTabBarButtonProps,
  type BottomTabNavigationOptions,
} from "@react-navigation/bottom-tabs";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "react-native-vector-icons/Ionicons";

import { LayoutWidth, RAIL_WIDTH, useIsWideWindow } from "../../shared/layout/layout";
import { useTheme } from "../../shared/theme/useTheme";
import type { MainTabParamList } from "../../shared/types/navigation";
import { NavigationRail } from "./NavigationRail";
import { ChatStack } from "./stacks/ChatStack";
import { CrashBoundary } from "../CrashScreen";
import { DashboardStack } from "./stacks/DashboardStack";
import { JournalStack } from "./stacks/JournalStack";
import { MoodStack } from "./stacks/MoodStack";
import { ProfileStack } from "./stacks/ProfileStack";

const Tab = createBottomTabNavigator<MainTabParamList>();

/** Screens that take the whole phone, without the tab bar. */
const FULLSCREEN_ROUTES = new Set([
  "ActiveChat",
  "CreateJournalEntry",
  "EditJournalEntry",
  "JournalEntryDetail",
  "MoodSelector",
  "MoodCalendar",
  "MoodInsights",
]);

// Imported directly, not with React.lazy: Metro's web build made chunks that
// could not be reached when opening a deep link.
/** One tab breaking leaves the others working. */
function withCrashBoundary(Page: React.ComponentType): React.ComponentType {
  return function SafePage() {
    return (
      <CrashBoundary>
        <Page />
      </CrashBoundary>
    );
  };
}

/** React Navigation makes these links inside a tab list, where only tabs belong. */
function WebTabButton({
  accessibilityLabel,
  accessibilityState,
  children,
  onPress,
  style,
}: BottomTabBarButtonProps): React.ReactElement {
  return (
    <TouchableOpacity
      accessibilityLabel={accessibilityLabel}
      aria-selected={accessibilityState?.selected ?? false}
      onPress={onPress ?? undefined}
      role="tab"
      style={style}
    >
      {children}
    </TouchableOpacity>
  );
}

const TABS: readonly {
  name: keyof MainTabParamList;
  component: React.ComponentType;
  label: string;
  icon: string;
  accessibilityLabel: string;
}[] = [
  { name: "DashboardTab", component: withCrashBoundary(DashboardStack), label: "Home", icon: "home", accessibilityLabel: "Home dashboard" },
  { name: "MoodTab", component: withCrashBoundary(MoodStack), label: "Mood", icon: "heart", accessibilityLabel: "Mood tracking" },
  { name: "ChatTab", component: withCrashBoundary(ChatStack), label: "Chat", icon: "chatbubbles", accessibilityLabel: "Chat with Solace" },
  { name: "JournalTab", component: withCrashBoundary(JournalStack), label: "Journal", icon: "book", accessibilityLabel: "Mental health journal" },
  { name: "ProfileTab", component: withCrashBoundary(ProfileStack), label: "Profile", icon: "person", accessibilityLabel: "User profile and settings" },
];

export function MainTabNavigator(): React.ReactElement {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWide = useIsWideWindow();
  const { palette } = useTheme();

  const tabBarStyle: BottomTabNavigationOptions["tabBarStyle"] = {
    backgroundColor: palette.midnight[950],
    borderTopColor: palette.aurora[300],
    borderTopWidth: 1,
    height: 60 + insets.bottom,
    paddingBottom: insets.bottom + 8,
    // Leaves each tab 44 high.
    paddingTop: 7,
  };

  return (
    <LayoutWidth width={isWide ? width - RAIL_WIDTH : width}>
      <Tab.Navigator
        // Back goes to the tab before, and not to Home from everywhere.
        backBehavior="history"
        initialRouteName="DashboardTab"
        sceneContainerStyle={isWide ? { marginLeft: RAIL_WIDTH } : undefined}
        tabBar={(props) =>
          isWide ? <NavigationRail {...props} /> : <BottomTabBar {...props} />
        }
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: palette.aurora[300],
          tabBarInactiveTintColor: palette.warm[400],
          tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        }}
      >
        {TABS.map((tab) => (
          <Tab.Screen
            key={tab.name}
            name={tab.name}
            component={tab.component}
            options={({ route }) => ({
              tabBarAccessibilityLabel: tab.accessibilityLabel,
              // Filled or drawn: the current tab shows without its colour.
              tabBarIcon: ({ color, focused, size }) => (
                <Icon name={focused ? tab.icon : `${tab.icon}-outline`} size={size} color={color} />
              ),
              tabBarButton: Platform.OS === "web" ? WebTabButton : undefined,
              tabBarLabel: tab.label,
              tabBarStyle: FULLSCREEN_ROUTES.has(
                getFocusedRouteNameFromRoute(route) ?? "",
              )
                ? { display: "none" }
                : tabBarStyle,
            })}
          />
        ))}
      </Tab.Navigator>
    </LayoutWidth>
  );
}
