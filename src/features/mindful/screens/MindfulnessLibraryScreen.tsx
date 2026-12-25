/** Practices to choose from, as large cards, and sounds below them. */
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
import { LinearGradient } from "expo-linear-gradient";

import { findPractice } from "@/shared/content/catalog";
import { useTheme } from "@/shared/theme/useTheme";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { Chip, GlassCard } from "@/shared/components/primitives";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { shape } from "@/shared/theme/shape";

export type SessionHue = "sage" | "aurora" | "peach" | "lavender";

export interface SessionItem {
  id: string;
  title: string;
  durationMinutes: number;
  hue: SessionHue;
  iconName: string;
  /** One line on what it helps with. */
  helps?: string;
}

export interface FeaturedSession {
  id: string;
  title: string;
  italicLine: string;
  durationMinutes: number;
  category: string;
}

export interface MindfulnessLibraryScreenProps {
  /** Selected category id. Defaults to "for-you". */
  selectedCategory?: string;
  /** Sessions grid items. Defaults provided. */
  sessions?: SessionItem[];
  /** Featured hero. Defaults provided. */
  featured?: FeaturedSession;
  onClose: () => void;
  onSounds: () => void;
  onSearch: () => void;
  onCategoryChange: (_id: string) => void;
  onSelectSession: (_id: string) => void;
  onFeatured: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

interface CategoryOption {
  id: string;
  label: string;
}

const CATEGORIES: CategoryOption[] = [
  { id: "for-you", label: "For you" },
  { id: "quick", label: "Quick" },
  { id: "sleep", label: "Sleep" },
  { id: "anxiety", label: "Anxiety" },
  { id: "focus", label: "Focus" },
  { id: "body-scan", label: "Body scan" },
  { id: "loving-kindness", label: "Loving-kindness" },
];

const WEEKLY_RESET = findPractice("monday-reset")!;

export const DEFAULT_FEATURED: FeaturedSession = {
  id: WEEKLY_RESET.id,
  title: WEEKLY_RESET.title,
  italicLine: "Meditation",
  durationMinutes: WEEKLY_RESET.durationMinutes ?? 10,
  category: "Featured",
};

export const DEFAULT_SESSIONS: SessionItem[] = [
  { id: "breath-478", title: "4-7-8 breath", durationMinutes: 3, hue: "sage", iconName: "wind", helps: "A slow breathing pattern for tense moments." },
  { id: "body-scan", title: "Body scan", durationMinutes: 10, hue: "lavender", iconName: "user-round", helps: "Notice your body, part by part, and let it rest." },
  { id: "loving-kindness", title: "Loving kindness", durationMinutes: 12, hue: "peach", iconName: "heart", helps: "Kind wishes, for yourself and for others." },
  { id: "noting", title: "Noting practice", durationMinutes: 15, hue: "aurora", iconName: "feather", helps: "Name your thoughts and let them pass." },
  { id: "wind-down", title: "Sleep wind-down", durationMinutes: 20, hue: "lavender", iconName: "moon", helps: "Slow down before sleep." },
  { id: "quick-reset", title: "Quick reset", durationMinutes: 2, hue: "peach", iconName: "zap", helps: "A short pause in a busy day." },
];

export function MindfulnessLibraryScreen({
  selectedCategory = "for-you",
  sessions = DEFAULT_SESSIONS,
  featured = DEFAULT_FEATURED,
  onClose,
  onSounds,
  onSearch,
  onCategoryChange,
  onSelectSession,
  onFeatured,
  testID = "mindfulness-library-screen",
  style,
}: MindfulnessLibraryScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();

  const hueColor = (hue: SessionHue): string => {
    switch (hue) {
      case "sage":
        return palette.sage[300];
      case "aurora":
        return palette.aurora[300];
      case "peach":
        return palette.peach[300];
      case "lavender":
        return palette.lavender[300];
      default:
        return palette.sage[300];
    }
  };

  const twoColumns = useHasTwoColumns();
  const { fontFamily } = typography;
  const soft = [styles.soft, { color: palette.warm[200], fontFamily: fontFamily.sans }];
  const heading = [styles.heading, { color: palette.warm[50], fontFamily: fontFamily.display }];
  const onGradient = { color: palette.midnight[950], fontFamily: fontFamily.sans };

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]} style={style} wide>
      <PageHeader
        title="Mindful"
        subtitle="Short practices and calm sounds"
        onBack={onClose}
        leaveLabel="Close mindfulness"
        leaveTestID="close-button"
        icons={[{ icon: "search", label: "Search practices", onPress: onSearch, testID: "search-button" }]}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <TouchableOpacity
          testID="featured-card"
          activeOpacity={0.9}
          onPress={onFeatured}
          accessibilityRole="button"
          accessibilityLabel={`Featured ${featured.title} ${featured.italicLine}, ${featured.durationMinutes} minutes`}
          style={styles.featured}
        >
          <LinearGradient
            colors={[palette.sage[300], palette.aurora[300], palette.lavender[300]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.text}>
            <Text style={[styles.featuredTitle, { color: palette.midnight[950], fontFamily: fontFamily.display }]}>
              {featured.title}
            </Text>
            <Text style={[styles.word, onGradient]}>{featured.italicLine}</Text>
            <Text style={[styles.soft, onGradient]}>{`${featured.durationMinutes} min`}</Text>
          </View>
          <View
            testID="featured-play-button"
            accessibilityElementsHidden aria-hidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.play, { backgroundColor: palette.warm[50] }]}
          >
            <AppIcon name="play" size={24} color={palette.midnight[950]} />
          </View>
        </TouchableOpacity>

        <Text accessibilityRole="header" style={[...heading, styles.section]}>
          Practices
        </Text>
        <View style={styles.chips} accessibilityRole="tablist" testID="categories-row">
          {CATEGORIES.map((cat) => (
            <Chip
              key={cat.id}
              testID={`category-${cat.id}`}
              label={cat.label}
              role="tab"
              selected={cat.id === selectedCategory}
              onPress={() => onCategoryChange(cat.id)}
            />
          ))}
        </View>

        <View testID="sessions-grid" style={styles.grid}>
          {sessions.map((session) => (
            <TouchableOpacity
              key={session.id}
              testID={`session-${session.id}`}
              onPress={() => onSelectSession(session.id)}
              accessibilityRole="button"
              accessibilityLabel={`${session.title}, ${session.durationMinutes} minutes`}
              accessibilityHint={session.helps}
              style={[styles.sessionWrap, twoColumns && styles.half]}
              activeOpacity={0.85}
            >
              <GlassCard style={styles.session}>
                <View style={styles.row}>
                  <View style={[styles.tile, { backgroundColor: `${hueColor(session.hue)}${palette.alpha[15]}` }]}>
                    <AppIcon name={session.iconName} size={24} color={hueColor(session.hue)} />
                  </View>
                  <View style={styles.text}>
                    <Text style={[styles.title, { color: palette.warm[50], fontFamily: fontFamily.sansSemibold }]}>
                      {session.title}
                    </Text>
                    <Text style={soft}>{`${session.durationMinutes} min`}</Text>
                    {session.helps ? <Text style={soft}>{session.helps}</Text> : null}
                  </View>
                </View>
              </GlassCard>
            </TouchableOpacity>
          ))}
        </View>

        <Text accessibilityRole="header" style={[...heading, styles.section]}>
          Sounds
        </Text>
        <TouchableOpacity
          testID="sounds-link"
          onPress={onSounds}
          accessibilityRole="button"
          accessibilityLabel="Sounds for resting and sleep"
        >
          <GlassCard style={styles.session}>
            <View style={styles.row}>
              <View style={[styles.tile, { backgroundColor: `${palette.aurora[300]}${palette.alpha[15]}` }]}>
                <AppIcon name="waves" size={24} color={palette.aurora[300]} />
              </View>
              <View style={styles.text}>
                <Text style={[styles.title, { color: palette.warm[50], fontFamily: fontFamily.sansSemibold }]}>
                  Sounds for resting and sleep
                </Text>
                <Text style={soft}>Rain, waves, a fire. They play until you stop them.</Text>
              </View>
              <AppIcon name="chevron-right" size={20} color={palette.warm[200]} />
            </View>
          </GlassCard>
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  featured: {
    alignItems: "center",
    borderRadius: shape.sheet,
    flexDirection: "row",
    gap: 16,
    minHeight: 128,
    overflow: "hidden",
    padding: 20,
  },
  featuredTitle: { fontSize: 22, lineHeight: 28 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  half: { flexBasis: "48%" },
  heading: { fontSize: 22, lineHeight: 28 },
  play: { alignItems: "center", borderRadius: shape.pill, height: 56, justifyContent: "center", width: 56 },
  row: { alignItems: "center", flexDirection: "row", gap: 16 },
  scroll: { paddingBottom: 32, paddingHorizontal: 20 },
  section: { marginBottom: 12, marginTop: 24 },
  session: { flexGrow: 1, padding: 16 },
  sessionWrap: { flexBasis: "100%", flexGrow: 1 },
  soft: { fontSize: 14, lineHeight: 21 },
  text: { flex: 1, gap: 2 },
  tile: { alignItems: "center", borderRadius: shape.tile, height: 56, justifyContent: "center", width: 56 },
  title: { fontSize: 18, lineHeight: 24 },
  word: { fontSize: 16, lineHeight: 23 },
});

export default MindfulnessLibraryScreen;
