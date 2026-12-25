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
  GlassCard,
  IconTile,
  type IconTileHue,
} from "@/shared/components/primitives";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";
import { shape } from "@/shared/theme/shape";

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
  /** Today, Yesterday or Earlier. */
  label: string;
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

function NotificationRow({
  item,
  onPress,
}: {
  item: NotificationItem;
  onPress: (id: string) => void;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  const { fontFamily } = typography;
  const soft = [styles.soft, { color: palette.warm[200], fontFamily: fontFamily.sans }];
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
    >
      <GlassCard style={styles.card}>
        <View style={styles.row}>
          <IconTile iconName={item.iconName} hue={item.hue} size={44} iconSize={20} />
          <View style={styles.words}>
            <Text style={[styles.title, { color: palette.warm[50], fontFamily: fontFamily.sansSemibold }]}>
              {item.title}
            </Text>
            <Text style={soft}>{item.description}</Text>
            <Text
              testID={`notification-time-${item.id}`}
              style={[styles.soft, { color: palette.warm[400], fontFamily: fontFamily.sans }]}
            >
              {item.time}
            </Text>
          </View>
          {item.unread ? (
            <View testID={`unread-dot-${item.id}`} style={styles.unread}>
              <View style={[styles.dot, { backgroundColor: palette.peach[300] }]} />
              <Text style={[styles.soft, { color: palette.peach[300], fontFamily: fontFamily.sansSemibold }]}>New</Text>
            </View>
          ) : null}
        </View>
      </GlassCard>
    </TouchableOpacity>
  );
}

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
  const { fontFamily } = typography;
  const groups = notifications ?? [];
  const soft = [styles.soft, { color: palette.warm[200], fontFamily: fontFamily.sans }];
  const heading = [styles.heading, { color: palette.warm[50], fontFamily: fontFamily.display }];
  const link = [styles.title, { color: palette.aurora[300], fontFamily: fontFamily.sansMedium }];

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style as ViewStyle | undefined}
    >
      <PageHeader
        testID="inbox"
        title="Notifications"
        subtitle={unreadCount ? `${unreadCount} new` : "You're all caught up"}
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {onMarkAllRead ? (
          <TouchableOpacity
            testID="mark-all-read-button"
            onPress={onMarkAllRead}
            accessibilityRole="button"
            accessibilityLabel="Mark all read"
            style={styles.markAll}
          >
            <Text style={link}>Mark all read</Text>
          </TouchableOpacity>
        ) : null}

        {groups.length === 0 ? (
          <GlassCard style={styles.empty}>
            <View testID="inbox-empty-state" style={styles.words}>
              <Text accessibilityRole="header" style={heading}>
                Nothing yet
              </Text>
              <Text style={soft}>Reminders you switch on will wait here for you.</Text>
            </View>
          </GlassCard>
        ) : null}

        {groups.map((group) => (
          <View key={group.id} testID={`notification-group-${group.id}`} style={styles.section}>
            <Text accessibilityRole="header" style={heading}>
              {group.label}
            </Text>
            {group.items.map((item) => (
              <NotificationRow key={item.id} item={item} onPress={(id) => onNotificationPress?.(id)} />
            ))}
          </View>
        ))}

        <TouchableOpacity testID="reminders-link" onPress={onReminders} accessibilityRole="button">
          <GlassCard style={styles.card}>
            <View style={styles.row}>
              <AppIcon name="bell" size={22} color={palette.aurora[300]} />
              <Text style={[link, styles.words]}>
                {groups.length === 0 ? "Set up reminders" : "Change reminders"}
              </Text>
              <AppIcon name="chevron-right" size={18} color={palette.warm[200]} />
            </View>
          </GlassCard>
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16 },
  dot: { borderRadius: shape.pill, height: 8, width: 8 },
  empty: { padding: 20 },
  heading: { fontSize: 22, lineHeight: 28 },
  markAll: { alignSelf: "flex-end", justifyContent: "center", minHeight: 44 },
  row: { alignItems: "center", flexDirection: "row", gap: 12 },
  scroll: { gap: 12, paddingBottom: 32, paddingHorizontal: 20 },
  section: { gap: 12, marginBottom: 12 },
  soft: { fontSize: 14, lineHeight: 21 },
  title: { fontSize: 16, lineHeight: 23 },
  unread: { alignItems: "center", alignSelf: "flex-start", flexDirection: "row", gap: 6 },
  words: { flex: 1, gap: 2 },
});

export default NotificationsDashboardScreen;
