/** Sounds that play until they are stopped. */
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

import { useTheme } from "@/shared/theme/useTheme";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { GlassCard } from "@/shared/components/primitives";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { a11yState } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SoundscapeGradientKey =
  | "lavender"
  | "sage"
  | "forest"
  | "warm"
  | "peach"
  | "lavenderSoft";

export interface Soundscape {
  id: string;
  title: string;
  iconName: string;
  gradient: SoundscapeGradientKey;
}

export interface NowPlayingState {
  id: string;
  title: string;
  /** Total minutes played for the current session. */
  minutes: number;
}

export interface SoundscapesScreenProps {
  nowPlaying?: NowPlayingState | null;
  sounds?: Soundscape[];
  onBack?: () => void;
  onSelectSound: (_id: string) => void;
  onTogglePlayback: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

export const DEFAULT_SOUNDS: Soundscape[] = [
  { id: "rain", title: "Gentle rain", iconName: "cloud-rain", gradient: "lavender" },
  { id: "ocean", title: "Ocean waves", iconName: "waves", gradient: "sage" },
  { id: "forest", title: "Forest night", iconName: "trees", gradient: "forest" },
  { id: "white-noise", title: "White noise", iconName: "radio", gradient: "warm" },
  { id: "fire", title: "Crackling fire", iconName: "flame", gradient: "peach" },
  { id: "bowl", title: "Tibetan bowl", iconName: "circle-dot", gradient: "lavenderSoft" },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SoundscapesScreen({
  nowPlaying = null,
  sounds = DEFAULT_SOUNDS,
  onBack,
  onSelectSound,
  onTogglePlayback,
  testID = "soundscapes-screen",
  style,
}: SoundscapesScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();

  const gradientFor = (key: SoundscapeGradientKey): [string, string] => {
    switch (key) {
      case "lavender":
        return [palette.lavender[300], palette.lavender[500]];
      case "lavenderSoft":
        return [palette.lavender[300], palette.lavender[500]];
      case "sage":
        return [palette.sage[300], palette.sage[700]];
      case "forest":
        return [palette.sage[700], palette.midnight[800]];
      case "warm":
        return [palette.warm[200], palette.warm[500]];
      case "peach":
        return [palette.peach[300], palette.peach[500]];
      default:
        return [palette.sage[300], palette.sage[700]];
    }
  };

  const twoColumns = useHasTwoColumns();
  const { fontFamily } = typography;

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]} style={style} wide>
      <PageHeader title="Sounds" subtitle="Each one plays until you stop it" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {nowPlaying ? (
          <GlassCard variant="strong" style={styles.nowCard} testID="now-playing-card">
            <View style={styles.nowRow}>
              <View style={styles.nowText}>
                <Text
                  testID="now-playing-title"
                  style={[styles.nowTitle, { color: palette.warm[50], fontFamily: fontFamily.sansSemibold }]}
                >
                  {nowPlaying.title}
                </Text>
                <Text
                  testID="now-playing-meta"
                  style={[styles.nowMeta, { color: palette.warm[200], fontFamily: fontFamily.sans }]}
                >
                  {`Playing · ${nowPlaying.minutes} min`}
                </Text>
              </View>
              <TouchableOpacity
                testID="now-playing-toggle"
                style={[styles.stop, { backgroundColor: palette.warm[50] }]}
                onPress={onTogglePlayback}
                accessibilityRole="button"
                accessibilityLabel={`Stop ${nowPlaying.title}`}
              >
                <AppIcon name="square" size={16} color={palette.midnight[950]} />
                <Text style={[styles.nowTitle, { color: palette.midnight[950], fontFamily: fontFamily.sansSemibold }]}>
                  Stop
                </Text>
              </TouchableOpacity>
            </View>
          </GlassCard>
        ) : null}

        <View testID="soundscapes-grid" style={styles.grid}>
          {sounds.map((sound) => {
            const isActive = nowPlaying?.id === sound.id;
            const colors = gradientFor(sound.gradient);
            // Dark on the light tiles, light on the one dark one.
            const ink = sound.gradient === "forest" ? palette.warm[50] : palette.midnight[950];
            return (
              <TouchableOpacity
                key={sound.id}
                testID={`sound-${sound.id}`}
                onPress={() => onSelectSound(sound.id)}
                accessibilityRole="button"
                accessibilityLabel={sound.title}
                {...a11yState({ selected: isActive }, "button")}
                activeOpacity={0.85}
                style={[
                  styles.tile,
                  twoColumns && styles.third,
                  { borderColor: isActive ? palette.warm[50] : "transparent" },
                ]}
              >
                <LinearGradient
                  colors={colors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <AppIcon name={sound.iconName} size={28} color={ink} />
                <View>
                  <Text style={[styles.tileTitle, { color: ink, fontFamily: fontFamily.sansSemibold }]}>
                    {sound.title}
                  </Text>
                  {isActive ? (
                    <View testID={`sound-active-indicator-${sound.id}`} style={styles.playing}>
                      <AppIcon name="volume-2" size={16} color={ink} />
                      <Text style={[styles.nowMeta, { color: ink, fontFamily: fontFamily.sans }]}>Playing</Text>
                    </View>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  nowCard: { marginBottom: 12, padding: 16 },
  nowMeta: { fontSize: 14, lineHeight: 21 },
  nowRow: { alignItems: "center", flexDirection: "row", gap: 12 },
  nowText: { flex: 1, minWidth: 0 },
  nowTitle: { fontSize: 16, lineHeight: 23 },
  playing: { alignItems: "center", flexDirection: "row", gap: 6 },
  scroll: { paddingBottom: 32, paddingHorizontal: 20 },
  stop: {
    alignItems: "center",
    borderRadius: shape.pill,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 48,
    minWidth: 96,
    paddingHorizontal: 20,
  },
  third: { flexBasis: "30%" },
  tile: {
    borderRadius: shape.card,
    borderWidth: 3,
    flexBasis: "42%",
    flexGrow: 1,
    gap: 16,
    justifyContent: "space-between",
    minHeight: 132,
    overflow: "hidden",
    padding: 16,
  },
  tileTitle: { fontSize: 18, lineHeight: 24 },
});

export default SoundscapesScreen;
