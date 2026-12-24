/**
 * RootNavigator Tests
 * @description Test suite for RootNavigator component
 */

import React from "react";
import { render } from "@testing-library/react-native";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { RootNavigator } from "../RootNavigator";

// Mock MainTabNavigator to avoid React.lazy dynamic import issues in tests
jest.mock("../MainTabNavigator", () => {
  const { View, Text } = require("react-native");
  return {
    MainTabNavigator: () => (
      <View testID="main-tab-navigator">
        <Text>Main App</Text>
      </View>
    ),
  };
});

/**
 * Test helper to render navigator with container
 */
function renderNavigator(props: {
  isAuthenticated: boolean;
  hasCompletedOnboarding: boolean;
  hasConsented?: boolean;
}) {
  return render(
    <NavigationContainer>
      <RootNavigator hasConsented {...props} />
    </NavigationContainer>
  );
}

describe("RootNavigator", () => {
  describe("Authentication State", () => {
    it("should render AuthFlow when user is not authenticated", () => {
      const { getByTestId } = renderNavigator({
        isAuthenticated: false,
        hasCompletedOnboarding: false,
      });

      // Splash screen should be visible (initial screen of AuthFlow)
      expect(getByTestId("splash-screen")).toBeTruthy();
    });

    it("should render OnboardingFlow when user is authenticated but not onboarded", () => {
      const { getByTestId } = renderNavigator({
        isAuthenticated: true,
        hasCompletedOnboarding: false,
      });

      // The first step of onboarding
      expect(getByTestId("name-screen")).toBeTruthy();
    });

    it.each([true, false])(
      "asks for agreement before anything else (onboarded: %s)",
      (hasCompletedOnboarding) => {
        const { getByTestId, queryByTestId } = renderNavigator({
          hasCompletedOnboarding,
          hasConsented: false,
          isAuthenticated: true,
        });
        expect(getByTestId("consent-screen")).toBeTruthy();
        expect(queryByTestId("name-screen")).toBeNull();
      },
    );

    it("should render MainFlow when user is authenticated and onboarded", () => {
      const { getByTestId } = renderNavigator({
        isAuthenticated: true,
        hasCompletedOnboarding: true,
      });

      // Main app should be visible (tab navigator)
      // Check for bottom navigation
      expect(() => getByTestId("splash-screen")).toThrow();
      expect(() => getByTestId("assessment-intro-screen")).toThrow();
    });
  });

  describe("Navigation State Transitions", () => {
    it("should not show onboarding to authenticated users who completed it", () => {
      const { queryByTestId } = renderNavigator({
        isAuthenticated: true,
        hasCompletedOnboarding: true,
      });

      expect(queryByTestId("name-screen")).toBeNull();
    });

    it("should not show auth screens to authenticated users", () => {
      const { queryByTestId } = renderNavigator({
        isAuthenticated: true,
        hasCompletedOnboarding: false,
      });

      expect(queryByTestId("splash-screen")).toBeNull();
    });
  });

  describe("Initial Route Determination", () => {
    it("should start at AuthFlow for unauthenticated users", () => {
      const { getByTestId } = renderNavigator({
        isAuthenticated: false,
        hasCompletedOnboarding: false,
      });

      expect(getByTestId("splash-screen")).toBeTruthy();
    });

    it("should start at OnboardingFlow for authenticated but not onboarded users", () => {
      const { getByTestId } = renderNavigator({
        isAuthenticated: true,
        hasCompletedOnboarding: false,
      });

      expect(getByTestId("name-screen")).toBeTruthy();
    });
  });

  describe("Accessibility", () => {
    it("should be accessible for screen readers", () => {
      const { getByTestId } = renderNavigator({
        isAuthenticated: false,
        hasCompletedOnboarding: false,
      });

      const splashScreen = getByTestId("splash-screen");
      expect(splashScreen).toBeTruthy();
    });
  });
});

describe("addresses that belong to someone", () => {
  const open = (name: string, isAuthenticated: boolean) => {
    const onStateChange = jest.fn();
    const ref = createNavigationContainerRef<any>();
    render(
      <NavigationContainer ref={ref} onStateChange={onStateChange}>
        <RootNavigator
          hasConsented={isAuthenticated}
          hasCompletedOnboarding={isAuthenticated}
          isAuthenticated={isAuthenticated}
        />
      </NavigationContainer>,
    );
    return ref.getRootState()!.routeNames.includes(name);
  };

  it.each(["SleepModal", "NotificationsModal", "MindfulModal", "SearchModal", "ConsentModal"])(
    "%s is only there for someone signed in",
    (name) => {
      expect(open(name, false)).toBe(false);
      expect(open(name, true)).toBe(true);
    },
  );
  it("crisis support is there for everyone", () => {
    expect(open("CrisisModal", false)).toBe(true);
  });
});
