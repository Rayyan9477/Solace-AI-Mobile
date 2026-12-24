/** Home: the check-in first, then what one could do. */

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
  ArticleCardV2,
  ContinueCard,
} from "@/shared/components/organisms/dashboard";
import {
  GlassCard,
  MoodPicker,
  IconTile,
  type IconTileHue,
  type MoodLevel,
} from "@/shared/components/primitives";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useHasTwoColumns, useLayoutWidth } from "@/shared/layout/layout";
import { useTheme } from "@/shared/theme/useTheme";
import { SUBHEADING } from "@/shared/utils/a11y";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Returns "Good morning", "Good afternoon", or "Good evening". */
export const computeGreeting = (date = new Date()): string => {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
};

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const computeDateLabel = (date = new Date()): string => {
  const day = DAY_NAMES[date.getDay()];
  const month = MONTH_NAMES[date.getMonth()];
  const d = date.getDate();
  return `${day}, ${month} ${d}`;
};

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface HomeArticle {
  id: string;
  title: string;
  category: string;
  readMinutes: number;
  iconName?: string;
  thumbnailGradient?: "sage" | "aurora" | "peach" | "lavender";
}

export interface HomeShortcut {
  id: string;
  label: string;
  iconName: string;
  hue: IconTileHue;
  onPress: () => void;
}

export interface HomeDashboardScreenProps {
  /** First name for the greeting, once we know it */
  userName?: string;
  /** Today's check-in mood (1–5 or null) */
  todayMood: MoodLevel | null;
  onMoodChange: (_m: MoodLevel | null) => void;
  /** When the five questions were answered last, e.g. "Dec 24". */
  checkedOn?: string;
  onCheck: () => void;
  /** Streak days */
  streakDays: number;
  /** Current Continue card (if any practice in-progress) */
  continueCard?: {
    title: string;
    subtitle: string;
    onPress: () => void;
  } | null;
  /** Today's practice list */
  articles: HomeArticle[];
  onArticlePress: (_id: string) => void;
  onAllPracticesPress: () => void;
  onNotificationsPress?: () => void;
  /** Ways into the parts of the app that have no tab. */
  shortcuts?: readonly HomeShortcut[];
  hasUnreadNotifications?: boolean;
  /** Date label override; defaults to computed today */
  dateLabel?: string;
  /**
   * Time-of-day greeting override; defaults to computeGreeting() based on
   * system time.
   */
  greeting?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Default articles export
// ---------------------------------------------------------------------------

export const DEFAULT_ARTICLES: HomeArticle[] = [
  {
    id: "breath-478",
    title: "4-7-8 calming breath",
    category: "Breathing",
    readMinutes: 3,
    thumbnailGradient: "sage",
  },
  {
    id: "body-scan",
    title: "Body scan",
    category: "Meditation",
    readMinutes: 10,
    thumbnailGradient: "peach",
  },
  {
    id: "loving-kindness",
    title: "Loving kindness",
    category: "Meditation",
    readMinutes: 12,
    thumbnailGradient: "lavender",
  },
];

/**
 * From this width three practices fit in the left column. Narrower, they go
 * under both columns, or "Meditation" would break in the middle.
 */
const PRACTICES_BESIDE = 900;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function HomeDashboardScreen({
  userName,
  todayMood,
  onMoodChange,
  checkedOn,
  onCheck,
  streakDays,
  continueCard,
  articles,
  onArticlePress,
  onAllPracticesPress,
  onNotificationsPress,
  hasUnreadNotifications = false,
  shortcuts = [],
  dateLabel,
  greeting,
  testID = "home-dashboard-screen",
  style,
}: HomeDashboardScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const twoColumns = useHasTwoColumns();
  const isBeside = useLayoutWidth() >= PRACTICES_BESIDE;

  const resolvedGreeting = greeting ?? computeGreeting();
  const lastCheck = checkedOn ? `Last answered ${checkedOn}.` : "Not answered yet.";
  const resolvedDateLabel = dateLabel ?? computeDateLabel();

  const practices = (
    <>
        {/* ---------------------------------------------------------------- */}
        {/* Today's practice section                                          */}
        {/* ---------------------------------------------------------------- */}
        <View style={styles.practiceHeader}>
          <Text
            testID="practice-heading"
            {...SUBHEADING}
            style={[
              styles.practiceTitle,
              {
                color: palette.warm[50],
                fontFamily: typography.fontFamily.display,
              },
            ]}
          >
            Today&apos;s practice
          </Text>

          <TouchableOpacity
            testID="all-practices-link"
            onPress={onAllPracticesPress}
            accessibilityRole="link"
            accessibilityLabel="All practices"
            style={styles.allPracticesButton}
          >
            <Text
              style={[
                styles.allPracticesText,
                { color: palette.aurora[300] },
              ]}
            >
              See all
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={twoColumns ? styles.practiceRow : styles.practiceScroll}
          testID="practice-scroll"
        >
          {(twoColumns ? articles.slice(0, 3) : articles).map((article) => (
            <ArticleCardV2
              style={twoColumns && styles.practiceCard}
              key={article.id}
              testID={`article-card-${article.id}`}
              title={article.title}
              category={article.category}
              readMinutes={article.readMinutes}
              iconName={article.iconName}
              thumbnailGradient={article.thumbnailGradient ?? "sage"}
              onPress={() => onArticlePress(article.id)}
            />
          ))}
        </ScrollView>
    </>
  );

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style as ViewStyle | undefined}
      wide
    >
      <PageHeader
        title={userName ? `${resolvedGreeting}, ${userName}` : resolvedGreeting}
        subtitle={resolvedDateLabel}
        icons={
          onNotificationsPress
            ? [
                {
                  hasDot: hasUnreadNotifications,
                  icon: "bell",
                  label: hasUnreadNotifications ? "Notifications, new" : "Notifications",
                  onPress: onNotificationsPress,
                  testID: "notifications-button",
                },
              ]
            : []
        }
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={twoColumns && styles.columns}>
        <View style={twoColumns && styles.mainColumn}>
        {/* ---------------------------------------------------------------- */}
        {/* Check-in card                                                     */}
        {/* ---------------------------------------------------------------- */}
        <GlassCard
          testID="checkin-card"
          style={styles.checkinCard}
        >
          <Text
            style={[
              styles.checkinQuestion,
              {
                color: palette.warm[50],
                fontFamily: typography.fontFamily.display,
              },
            ]}
          >
            How are you right now?
          </Text>

          <MoodPicker
            testID="mood-selector"
            value={todayMood}
            onChange={onMoodChange}
            size={48}
            accessibilityLabel="Current mood"
          />
        </GlassCard>

        {shortcuts.length > 0 ? (
          <View style={styles.shortcutRow} testID="home-shortcuts">
            {shortcuts.map((shortcut) => (
              <TouchableOpacity
                key={shortcut.id}
                testID={`shortcut-${shortcut.id}`}
                onPress={shortcut.onPress}
                accessibilityRole="button"
                accessibilityLabel={shortcut.label}
                style={styles.shortcut}
              >
                <IconTile
                  iconName={shortcut.iconName}
                  hue={shortcut.hue}
                  size={48}
                  iconSize={22}
                />
                <Text style={[styles.shortcutLabel, { color: palette.warm[200] }]}>
                  {shortcut.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

{isBeside ? practices : null}
        </View>

        <View style={twoColumns && styles.sideColumn}>
        {/* When the short check was done. Never a mark for how someone feels. */}
        <TouchableOpacity
          testID="check-tile"
          onPress={onCheck}
          accessibilityRole="button"
          accessibilityLabel={`How have you been lately? Five short questions. ${lastCheck}`}
        >
          <GlassCard style={styles.row}>
            <View style={styles.rowInner}>
              <IconTile iconName="list" hue="aurora" size={44} />
              <View style={styles.rowWords}>
                <Text style={[styles.rowTitle, { color: palette.warm[50], fontFamily: typography.fontFamily.sansSemibold }]}>
                  How have you been lately?
                </Text>
                <Text
                  testID="checked-on"
                  style={[styles.rowText, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}
                >
                  {`Five short questions. ${lastCheck}`}
                </Text>
              </View>
              <AppIcon name="chevron-right" size={20} color={palette.warm[200]} />
            </View>
          </GlassCard>
        </TouchableOpacity>

        {streakDays > 0 ? (
          <GlassCard
            testID="streak-tile"
            style={styles.row}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${streakDays} ${streakDays === 1 ? "day" : "days"} in a row`}
          >
            <View style={styles.rowInner}>
              <IconTile iconName="flame" hue="peach" size={44} />
              <View style={styles.rowWords}>
                <Text
                  testID="streak-value"
                  style={[styles.rowTitle, { color: palette.warm[50], fontFamily: typography.fontFamily.sansSemibold }]}
                >
                  {`${streakDays} ${streakDays === 1 ? "day" : "days"} in a row`}
                </Text>
                <Text style={[styles.rowText, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
                  With a check-in every day
                </Text>
              </View>
            </View>
          </GlassCard>
        ) : null}

        {/* ---------------------------------------------------------------- */}
        {/* ContinueCard (optional)                                           */}
        {/* ---------------------------------------------------------------- */}
        {continueCard ? (
          <ContinueCard
            testID="continue-card"
            practiceTitle={continueCard.title}
            practiceSubtitle={continueCard.subtitle}
            ctaLabel="Pick up where you left off"
            onPress={continueCard.onPress}
            style={styles.continueCard}
          />
        ) : null}

        </View>
        </View>
        {isBeside ? null : practices}
      </ScrollView>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles (properties alphabetically sorted)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  allPracticesButton: { justifyContent: "center", minHeight: 44 },
  allPracticesText: { fontFamily: "Inter_600SemiBold", fontSize: 16 },
  checkinCard: { padding: 20 },
  checkinQuestion: { fontSize: 20, lineHeight: 26, marginBottom: 16 },
  columns: { flexDirection: "row", gap: 24 },
  continueCard: { marginTop: 12 },
  mainColumn: { flex: 1, minWidth: 0 },
  // On a wide window three of them share the room, instead of being cut off.
  practiceCard: { flex: 1, marginRight: 0, width: "auto" },
  practiceHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
    marginTop: 24,
  },
  practiceRow: { flexDirection: "row", gap: 12, width: "100%" },
  practiceScroll: { paddingRight: 8 },
  practiceTitle: { fontSize: 22, lineHeight: 28 },
  row: { marginBottom: 12, padding: 16 },
  rowInner: { alignItems: "center", flexDirection: "row", gap: 14 },
  rowText: { fontSize: 14, lineHeight: 20 },
  rowTitle: { fontSize: 16, lineHeight: 22 },
  rowWords: { flex: 1, gap: 2 },
  scroll: { paddingBottom: 40, paddingHorizontal: 20 },
  shortcut: { alignItems: "center", flex: 1, gap: 8, minHeight: 44 },
  shortcutLabel: { fontFamily: "Inter_500Medium", fontSize: 14 },
  shortcutRow: { flexDirection: "row", gap: 8, marginVertical: 20 },
  sideColumn: { width: 340 },
});

export default HomeDashboardScreen;
