/**
 * BottomNavigation Component
 * @description Bottom tab navigation bar for main app navigation
 * @task Task 2.3.2: BottomNavigation Component (Sprint 2.3 - Molecules Navigation)
 * @phase Phase 3C: Refactored to use theme tokens
 *
 * Features:
 * - 2-5 tab support
 * - Active/inactive states with icons
 * - Badge support for notifications
 * - Optional labels
 * - Disabled state per tab
 * - Full accessibility support
 */

import React, { useMemo } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  type ViewStyle,
} from "react-native";
import type {
  BottomNavigationProps,
  NavTab,
} from "./BottomNavigation.types";
import { palette } from "../../../theme";
import { a11yState } from "@/shared/utils/a11y";

/**
 * Color tokens from theme
 */
const colors = {
  // Background
  background: palette.midnight[950],

  // Text
  labelActive: palette.indigo[400],
  labelInactive: palette.warm[500],
  labelDisabled: palette.midnight[700],

  // Badge
  badge: palette.red[500],
  badgeText: palette.warm[50],

  // Border
  border: palette.midnight[700],

  // Pressed
  pressed: `${palette.indigo[400]}${palette.alpha[10]}`,
};

/**
 * Format badge count (99+ for large numbers)
 */
function formatBadgeCount(count: number): string {
  if (count > 99) return "99+";
  return count.toString();
}

/**
 * BottomNavigation Component
 *
 * @example
 * ```tsx
 * // Basic navigation
 * <BottomNavigation
 *   tabs={[
 *     { key: 'home', label: 'Home', icon: <HomeIcon /> },
 *     { key: 'chat', label: 'Chat', icon: <ChatIcon />, badge: 3 },
 *     { key: 'profile', label: 'Profile', icon: <ProfileIcon /> },
 *   ]}
 *   activeTab="home"
 *   onTabPress={(key) => navigation.navigate(key)}
 * />
 *
 * // Without labels
 * <BottomNavigation
 *   tabs={tabs}
 *   activeTab={currentTab}
 *   onTabPress={handleTabPress}
 *   showLabels={false}
 * />
 * ```
 */
export function BottomNavigation({
  tabs,
  activeTab,
  onTabPress,
  showLabels = true,
  showBorder = false,
  isLoading = false,
  testID,
  accessibilityLabel,
  style,
}: BottomNavigationProps): React.ReactElement {
  // Compute container styles
  const containerStyle = useMemo((): ViewStyle => {
    const baseStyle: ViewStyle = {
      flexDirection: "row",
      backgroundColor: colors.background,
      paddingBottom: 8,
      paddingTop: 8,
    };

    if (showBorder) {
      baseStyle.borderTopWidth = 1;
      baseStyle.borderTopColor = colors.border;
    }

    return baseStyle;
  }, [showBorder]);

  // Render single tab
  const renderTab = (tab: NavTab) => {
    const isActive = tab.key === activeTab;
    const isDisabled = tab.disabled || isLoading;
    const hasBadge = tab.badge !== undefined && tab.badge > 0;

    // Determine which icon to show
    const iconToShow = isActive && tab.activeIcon ? tab.activeIcon : tab.icon;

    const handlePress = () => {
      if (!isDisabled) {
        onTabPress(tab.key);
      }
    };

    return (
      <Pressable
        key={tab.key}
        testID={testID ? `${testID}-tab-${tab.key}` : `nav-tab-${tab.key}`}
        onPress={handlePress}
        disabled={isDisabled}
        accessibilityRole="tab"
        accessibilityLabel={tab.accessibilityLabel || tab.label}
        {...a11yState({
          selected: isActive,
          disabled: isDisabled,
        }, "tab")}
        style={({ pressed }) => [
          styles.tab,
          pressed && !isDisabled && styles.tabPressed,
        ]}
      >
        {/* Icon Container with Badge */}
        <View style={styles.iconContainer}>
          {iconToShow}
          {hasBadge && (
            <View
              testID={testID ? `${testID}-tab-${tab.key}-badge` : `nav-tab-${tab.key}-badge`}
              style={styles.badge}
            >
              <Text style={styles.badgeText}>
                {formatBadgeCount(tab.badge!)}
              </Text>
            </View>
          )}
        </View>

        {/* Label */}
        {showLabels && (
          <Text
            style={[
              styles.label,
              isActive && styles.labelActive,
              isDisabled && styles.labelDisabled,
            ]}
            numberOfLines={1}
          >
            {tab.label}
          </Text>
        )}
      </Pressable>
    );
  };

  return (
    <View
      testID={testID}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[containerStyle, style]}
    >
      {tabs.map(renderTab)}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    backgroundColor: colors.badge,
    borderRadius: 8,
    height: 16,
    justifyContent: "center",
    minWidth: 16,
    paddingHorizontal: 4,
    position: "absolute",
    right: -8,
    top: -4,
  },
  badgeText: {
    color: colors.badgeText,
    fontSize: 11,
    fontWeight: "700",
  },
  iconContainer: {
    alignItems: "center",
    height: 28,
    justifyContent: "center",
    position: "relative",
    width: 28,
  },
  label: {
    color: colors.labelInactive,
    fontSize: 11,
    marginTop: 4,
    textAlign: "center",
  },
  labelActive: {
    color: colors.labelActive,
    fontWeight: "600",
  },
  labelDisabled: {
    color: colors.labelDisabled,
  },
  tab: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingVertical: 4,
  },
  tabPressed: {
    backgroundColor: colors.pressed,
  },
});

export default BottomNavigation;
