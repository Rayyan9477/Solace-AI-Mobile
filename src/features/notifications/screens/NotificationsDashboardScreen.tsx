/** The inbox: reminders that were given, by day. */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  BracketLabel,
  GlassCard,
  IconTile,
  type IconTileHue,
} from "@/shared/components/primitives";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface NotificationItem {
  id: string;
  iconName: string;
  hue: IconTileHue;
  title: string;
  description: string;
  /** Time-ago string e.g. "3m", "2h", "6:30 PM". */
  time: string;
  unread?: boolean;
}

export interface NotificationGroup {
  id: string;
  /** Bracket label (Today / Yesterday / Earlier this week). */
  label: string;
  /** Whether the whole section renders at 65% opacity (read state). */
  faded?: boolean;
  items: NotificationItem[];
}

export interface NotificationsDashboardScreenProps {
  notifications?: NotificationGroup[];
  unreadCount?: number;
  onBack: () => void;
  onMarkAllRead?: () => void;
  onNotificationPress?: (id: string) => void;
  /** To where reminders are switched on and off. */
  onReminders: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Notification row
// ---------------------------------------------------------------------------

interface NotificationRowProps {
  item: NotificationItem;
  onPress: (id: string) => void;
}

function NotificationRow({
  item,
  onPress,
}: NotificationRowProps): React.ReactElement {
  const { palette, typography } = useTheme();

  const a11yLabel = `${item.title}. ${item.description.replace(/\.$/, "")}. ${item.time}${
    item.unread ? ", unread" : ""
  }.`;

  return (
    <TouchableOpacity
      testID={`notification-row-${item.id}`}
      onPress={() => onPress(item.id)}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      activeOpacity={0.85}
      style={rowStyles.touchable}
    >
      <GlassCard radius={20} style={rowStyles.card}>
        {item.unread ? (
          <View
            testID={`unread-dot-${item.id}`}
            style={[
              rowStyles.unreadDot,
              { backgroundColor: palette.peach[300] },
            ]}
            accessibilityElementsHidden aria-hidden
            importantForAccessibility="no-hide-descendants"
          />
        ) : null}

        <View style={rowStyles.inner}>
          <IconTile
            iconName={item.iconName}
            hue={item.hue}
            size={40}
            iconSize={16}
            style={rowStyles.iconTile}
          />
          <View style={rowStyles.body}>
            <Text
              style={[
                rowStyles.title,
                {
                  color: palette.warm[50],
                  fontFamily: typography.fontFamily.sansMedium,
                },
              ]}
              numberOfLines={2}
            >
              {item.title}
            </Text>
            <Text
              style={[rowStyles.description, { color: palette.warm[500] }]}
              numberOfLines={2}
            >
              {item.description}
            </Text>
            <Text
              testID={`notification-time-${item.id}`}
              style={[
                rowStyles.time,
                {
                  color: palette.warm[500],
                  fontFamily: typography.fontFamily.mono,
                },
              ]}
            >
              {item.time}
            </Text>
          </View>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function NotificationsDashboardScreen({
  notifications,
  unreadCount,
  onBack,
  onMarkAllRead,
  onNotificationPress,
  onReminders,
  testID = "notifications-dashboard-screen",
  style,
}: NotificationsDashboardScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const groups = notifications ?? [];

  const handleNotificationPress = (id: string): void => {
    onNotificationPress?.(id);
  };

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style as ViewStyle | undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* miniHeader: back / "Notifications" / Mark all read */}
        <View style={styles.miniHeader}>
          <TouchableOpacity
            testID="back-button"
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={{ bottom: 8, left: 8, right: 8, top: 8 }}
            style={[
              styles.iconButton,
              {
                backgroundColor: palette.midnight[800],
                borderColor: palette.midnight[600],
              },
            ]}
          >
            <AppIcon name="arrow-left" size={16} color={palette.warm[400]} />
          </TouchableOpacity>

          <BracketLabel variant="muted">Notifications</BracketLabel>

          {onMarkAllRead ? (
          <TouchableOpacity
            testID="mark-all-read-button"
            onPress={onMarkAllRead}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
            hitSlop={{ bottom: 8, left: 8, right: 8, top: 8 }}
            style={styles.markAllButton}
          >
            <Text
              style={[
                styles.markAllText,
                {
                  color: palette.aurora[300],
                  fontFamily: typography.fontFamily.sansMedium,
                },
              ]}
            >
              Mark all read
            </Text>
          </TouchableOpacity>
          ) : (
            <View style={styles.markAllButton} />
          )}
        </View>

        {/* Inbox headline + subtitle */}
        <Text
          testID="inbox-headline"
          accessibilityRole="header"
          style={[
            styles.headline,
            {
              color: palette.warm[50],
              fontFamily: typography.fontFamily.displayRegular,
            },
          ]}
        >
          Inbox
        </Text>
        <Text
          testID="inbox-subtitle"
          style={[styles.subtitle, { color: palette.warm[400] }]}
        >
          <Text
            style={[
              styles.subtitleAccent,
              {
                color: palette.peach[300],
                fontFamily: typography.fontFamily.sansMedium,
              },
            ]}
          >
            {unreadCount ? `${unreadCount} new` : "All caught up"}
          </Text>
          
        </Text>

        <TouchableOpacity
          testID="reminders-link"
          onPress={onReminders}
          accessibilityRole="button"
          style={styles.remindersLink}
        >
          <AppIcon name="bell" size={16} color={palette.aurora[300]} />
          <Text
            style={{ color: palette.aurora[300], fontFamily: typography.fontFamily.sansMedium }}
          >
            {groups.length === 0 ? "Set up reminders" : "Change reminders"}
          </Text>
        </TouchableOpacity>

        {/* Sections — nothing is rendered until real notifications exist */}
        {groups.length === 0 ? (
          <View testID="inbox-empty-state" style={styles.section}>
            <BracketLabel variant="muted">Nothing yet</BracketLabel>
            <Text style={[styles.subtitle, { color: palette.warm[400] }]}>
              Reminders you switch on will wait here for you.
            </Text>
          </View>
        ) : null}

        {groups.map((group) => (
          <View
            key={group.id}
            testID={`notification-group-${group.id}`}
            style={[styles.section, group.faded ? styles.sectionFaded : null]}
          >
            <View style={styles.sectionHeader}>
              <BracketLabel variant="muted">{group.label}</BracketLabel>
            </View>
            <View style={styles.list}>
              {group.items.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  onPress={handleNotificationPress}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles (alphabetically sorted)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  headline: {
    fontSize: 30,
    fontWeight: "300",
    lineHeight: 36,
    marginTop: 16,
  },
  iconButton: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  list: {
    gap: 8,
  },
  markAllButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  markAllText: {
    fontSize: 13,
  },
  miniHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  remindersLink: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: 8,
    minHeight: 44,
  },
  scroll: {
    paddingBottom: 80,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  section: {
    marginTop: 20,
  },
  sectionFaded: {
    opacity: 0.65,
  },
  sectionHeader: {
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    marginTop: 4,
  },
  subtitleAccent: {
    fontSize: 14,
  },
});

const rowStyles = StyleSheet.create({
  body: {
    flex: 1,
    minWidth: 0,
  },
  card: {
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 14,
    position: "relative",
  },
  description: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  iconTile: {
    flexShrink: 0,
    marginRight: 12,
  },
  inner: {
    alignItems: "flex-start",
    flexDirection: "row",
  },
  time: {
    fontSize: 13,
    marginTop: 6,
  },
  title: {
    fontSize: 13,
    lineHeight: 18,
  },
  touchable: {
    width: "100%",
  },
  unreadDot: {
    borderRadius: 999,
    height: 8,
    position: "absolute",
    right: 14,
    top: 14,
    width: 8,
    zIndex: 2,
  },
});

export default NotificationsDashboardScreen;
