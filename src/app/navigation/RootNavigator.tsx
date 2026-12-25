/**
 * Root Navigator
 * @description Top-level navigator that orchestrates all app flows
 * @module Navigation
 * @phase Phase 3C: Refactored to use theme tokens
 *
 * Navigation Flow:
 * 1. AuthFlow - User not authenticated (Splash → Welcome → SignIn/SignUp)
 * 2. OnboardingFlow - First-time user setup (Profile → Assessment)
 * 3. MainFlow - Main app with bottom tabs
 *
 * The navigator switches between flows based on:
 * - isAuthenticated: User has valid session
 * - hasCompletedOnboarding: User has finished profile setup and assessment
 */

import React from "react";
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from "react-native";
import type { NavigationProp } from "@react-navigation/native";
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../shared/types/navigation";
import { useTheme } from "../../shared/theme/useTheme";
import { DialogFrame } from "../../shared/layout/DialogFrame";
import { Rail, type RailPage } from "./NavigationRail";
import { WithHelp } from "./WithHelp";
import { LayoutWidth, RAIL_WIDTH, useIsWideWindow } from "../../shared/layout/layout";
import { useAuth } from "../AuthContext";
import { ReminderRunner } from "../ReminderRunner";
import { CrashBoundary } from "../CrashScreen";
import { NotFoundRoute } from "./NotFoundRoute";
import { AccountLinkStack } from "./AccountLinks";
import { closeFlow } from "./closeFlow";
import { useSamePlace } from "./useSamePlace";
import { ConsentAgain, ConsentGate } from "./ConsentFlow";

// Flow Navigators
import { AuthStack } from "./AuthStack";
import { OnboardingStack } from "./OnboardingStack";
import { MainTabNavigator } from "./MainTabNavigator";

// Feature Modal Stacks
import { CheckStack } from "./stacks/CheckStack";
import { SleepStack } from "./stacks/SleepStack";
import { NotificationsStack } from "./stacks/NotificationsStack";
import { MindfulStack } from "./stacks/MindfulStack";
import { SearchStack } from "./stacks/SearchStack";
import { CrisisStack } from "./stacks/CrisisStack";

const Stack = createNativeStackNavigator<RootStackParamList>();

type DialogName =
  | "CheckModal"
  | "SleepModal"
  | "NotificationsModal"
  | "MindfulModal"
  | "SearchModal"
  | "ConsentModal"
  | "AccountLinkModal"
  | "CrisisModal";

/** Shows a flow in a {@link DialogFrame}. */
function inDialog(
  Flow: React.ComponentType<any>,
  label: string,
): React.ComponentType<NativeStackScreenProps<RootStackParamList, DialogName>> {
  return function Dialog(props) {
    const { navigation } = props;
    const dismiss = React.useCallback(() => closeFlow(navigation), [navigation]);
    return (
      <DialogFrame label={label} onDismiss={dismiss}>
        <CrashBoundary>
          <WithHelp hasRail={false}>
            <Flow {...props} />
          </WithHelp>
        </CrashBoundary>
      </DialogFrame>
    );
  };
}

/** A page of its own beside the rail on a wide window; on a phone, over everything. */
function asPage(
  Flow: React.ComponentType<any>,
  current?: RailPage,
): React.ComponentType<NativeStackScreenProps<RootStackParamList, DialogName>> {
  return function Page(props) {
    const root = props.navigation as unknown as NavigationProp<RootStackParamList>;
    const { width } = useWindowDimensions();
    const isWide = useIsWideWindow();
    // The tree keeps its shape at both sizes, for the reason in DialogFrame.
    return (
      <View style={styles.fill}>
        {isWide ? (
          <Rail
            current={current}
            root={root}
            onTab={(screen) => root.navigate("MainFlow", { screen } as RootStackParamList["MainFlow"], { pop: true })}
          />
        ) : null}
        <View key="content" style={[styles.fill, isWide && { marginLeft: RAIL_WIDTH }]}>
          <LayoutWidth width={isWide ? width - RAIL_WIDTH : width}>
            <CrashBoundary>
              <WithHelp>
                <Flow {...props} />
              </WithHelp>
            </CrashBoundary>
          </LayoutWidth>
        </View>
      </View>
    );
  };
}

/** These show or save what belongs to someone, so someone has to be there. */
const PERSONAL_PAGES = [
  { name: "SleepModal", component: asPage(SleepStack, "sleep") },
  { name: "NotificationsModal", component: asPage(NotificationsStack) },
  { name: "MindfulModal", component: asPage(MindfulStack, "mindful") },
  { name: "SearchModal", component: asPage(SearchStack, "search") },
] as const;

const PERSONAL_DIALOGS = [
  { name: "CheckModal", component: inDialog(CheckStack, "How you are doing") },
  { name: "ConsentModal", component: inDialog(ConsentAgain, "Agreements") },
] as const;

/** Open to everyone. */
const PUBLIC_DIALOGS = [
  { name: "AccountLinkModal", component: inDialog(AccountLinkStack, "Your account") },
  { name: "CrisisModal", component: inDialog(CrisisStack, "Crisis support") },
] as const;

/**
 * Root Navigator Props
 */
interface RootNavigatorProps {
  /** Whether the user is authenticated */
  isAuthenticated: boolean;
  /** Whether the user has agreed to the current documents */
  hasConsented: boolean;
  /** Whether the user has completed onboarding */
  hasCompletedOnboarding: boolean;
}

/**
 * RootNavigator Component
 * @description Root navigator that manages auth state and flow transitions
 * @param {RootNavigatorProps} props - Navigator props
 * @returns {React.ReactElement} Root navigator
 */
export function RootNavigator({
  isAuthenticated,
  hasConsented,
  hasCompletedOnboarding,
}: RootNavigatorProps): React.ReactElement {
  /**
   * Determine initial route based on auth state
   * - Not authenticated → AuthFlow
   * - Authenticated but not onboarded → OnboardingFlow
   * - Authenticated and onboarded → MainFlow
   */
  const getInitialRouteName = (): keyof RootStackParamList => {
    if (!isAuthenticated) {
      return "AuthFlow";
    }
    if (!hasConsented) {
      return "ConsentFlow";
    }
    if (!hasCompletedOnboarding) {
      return "OnboardingFlow";
    }
    return "MainFlow";
  };

  const isWide = useIsWideWindow();
  const { colors } = useTheme();
  const isInApp = isAuthenticated && hasConsented && hasCompletedOnboarding;

  return (
    <Stack.Navigator
      initialRouteName={getInitialRouteName()}
      screenOptions={{
        headerShown: false,
        animation: "fade",
        contentStyle: {
          backgroundColor: colors.background.primary,
        },
      }}
    >
      {/* Authentication Flow */}
      {!isAuthenticated && (
        <Stack.Screen
          name="AuthFlow"
          component={AuthStack}
          options={{
            animation: "none", // No animation for initial auth flow
          }}
        />
      )}

      {isAuthenticated && !hasConsented && (
        <Stack.Screen
          name="ConsentFlow"
          component={ConsentGate}
          options={{ gestureEnabled: false }}
        />
      )}

      {/* Onboarding Flow */}
      {isAuthenticated && hasConsented && !hasCompletedOnboarding && (
        <Stack.Screen
          name="OnboardingFlow"
          component={OnboardingStack}
          options={{
            animation: "slide_from_right",
            gestureEnabled: false, // Prevent going back to auth
          }}
        />
      )}

      {/* Main App Flow */}
      {isAuthenticated && hasConsented && hasCompletedOnboarding && (
        <Stack.Screen
          name="MainFlow"
          component={MainTabNavigator}
          options={{
            animation: "fade",
            gestureEnabled: false, // Prevent going back to onboarding
          }}
        />
      )}

      {/* Any address the app does not know */}
      <Stack.Screen name="NotFound" component={NotFoundRoute} />

      {(isInApp ? PERSONAL_PAGES : []).map(({ name, component }) => (
        <Stack.Screen
          key={name}
          name={name}
          component={component}
          options={isWide ? { animation: "none" } : { animation: "slide_from_bottom", presentation: "modal" }}
        />
      ))}

      {/* Reachable from anywhere: dialogs on wide windows, screens on phones */}
      {[...(isInApp ? PERSONAL_DIALOGS : []), ...PUBLIC_DIALOGS].map(({ name, component }) => (
        <Stack.Screen
          key={name}
          name={name}
          component={component}
          options={{
            animation: isWide ? "fade" : "slide_from_bottom",
            contentStyle: isWide ? styles.seeThrough : undefined,
            presentation: isWide ? "transparentModal" : "modal",
          }}
        />
      ))}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  seeThrough: { backgroundColor: "transparent" },
});

/**
 * Default export connected to AuthContext
 */
export default function RootNavigatorContainer(): React.ReactElement {
  const { isAuthenticated, hasConsented, hasCompletedOnboarding, isLoading, sessionExpired, user } =
    useAuth();
  const { colors } = useTheme();
  const isInApp = isAuthenticated && hasConsented && hasCompletedOnboarding;
  useSamePlace(isInApp ? user?.id : undefined, sessionExpired);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background.primary }}>
        <ActivityIndicator size="large" color={colors.text.primary} />
      </View>
    );
  }

  return (
    <>
      {isInApp ? <ReminderRunner /> : null}
      <RootNavigator
        isAuthenticated={isAuthenticated}
        hasConsented={hasConsented}
        hasCompletedOnboarding={hasCompletedOnboarding}
      />
    </>
  );
}
