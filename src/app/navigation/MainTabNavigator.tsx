/**
 * The five main sections: a tab bar at the bottom on phones, a rail on the left
 * on wide windows.
 */
import React from "react";
import { useWindowDimensions } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import { LayoutWidth, RAIL_WIDTH, useIsWideWindow } from "../../shared/layout/layout";
import type { MainTabParamList } from "../../shared/types/navigation";
import { CrashBoundary } from "../CrashScreen";
import { NavigationRail } from "./NavigationRail";
import { ChatStack } from "./stacks/ChatStack";
import { DashboardStack } from "./stacks/DashboardStack";
import { JournalStack } from "./stacks/JournalStack";
import { MoodStack } from "./stacks/MoodStack";
import { ProfileStack } from "./stacks/ProfileStack";
import { TabBar } from "./TabBar";
import { TABS } from "./tabs";
import { WithHelp } from "./WithHelp";

const Tab = createBottomTabNavigator<MainTabParamList>();

// Imported directly, not with React.lazy: Metro's web build made chunks that
// could not be reached when opening a deep link.
/** One tab breaking leaves the others working. */
function asTab(Page: React.ComponentType): React.ComponentType {
  return function SafePage() {
    return (
      <CrashBoundary>
        <WithHelp>
          <Page />
        </WithHelp>
      </CrashBoundary>
    );
  };
}

const PAGES: Readonly<Record<keyof MainTabParamList, React.ComponentType>> = {
  DashboardTab: asTab(DashboardStack),
  MoodTab: asTab(MoodStack),
  ChatTab: asTab(ChatStack),
  JournalTab: asTab(JournalStack),
  ProfileTab: asTab(ProfileStack),
};

export function MainTabNavigator(): React.ReactElement {
  const { width } = useWindowDimensions();
  const isWide = useIsWideWindow();

  return (
    <LayoutWidth width={isWide ? width - RAIL_WIDTH : width}>
      <Tab.Navigator
        // Back goes to the tab before, and not to Home from everywhere.
        backBehavior="history"
        initialRouteName="DashboardTab"
        tabBar={(props) => (isWide ? <NavigationRail {...props} /> : <TabBar {...props} />)}
        screenOptions={{
          headerShown: false,
          sceneStyle: isWide ? { marginLeft: RAIL_WIDTH } : undefined,
        }}
      >
        {(Object.keys(PAGES) as (keyof MainTabParamList)[]).map((name) => (
          <Tab.Screen
            key={name}
            name={name}
            component={PAGES[name]}
            options={{ title: TABS[name]!.label }}
          />
        ))}
      </Tab.Navigator>
    </LayoutWidth>
  );
}
