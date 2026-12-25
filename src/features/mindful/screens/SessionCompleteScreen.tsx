/**
 * After a practice: a warm, short page. Someone who looked for help a short
 * while ago gets no praise and no figures.
 */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from "react-native";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { BreathingOrb, GlassCard } from "@/shared/components/primitives";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";

export interface SessionCompleteScreenProps {
  /** Minutes for this session. */
  sessionMinutes: number;
  /** Title displayed in the body copy. */
  sessionTitle: string;
  /** Default true. */
  isSaved?: boolean;
  /** Minutes practised today. */
  totalMinutes: number;
  /** Days in a row with a practice. */
  streakDays: number;
  /** Someone looked for help a short while ago: no praise, no figures. */
  isQuiet?: boolean;
  /** Practices finished so far. */
  sessionCount: number;
  onClose: () => void;
  onCheckIn: () => void;
  onBack: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function SessionCompleteScreen({
  sessionMinutes,
  sessionTitle,
  isSaved = true,
  totalMinutes,
  streakDays,
  isQuiet = false,
  sessionCount,
  onClose,
  onCheckIn,
  onBack,
  testID = "session-complete-screen",
  style,
}: SessionCompleteScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { fontFamily } = typography;
  const figures = [
    { id: "total", value: totalMinutes, label: "Minutes today" },
    { id: "streak", value: streakDays, label: "Days of practice in a row" },
    { id: "mood", value: sessionCount, label: "Practices so far" },
  ];

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]} style={style}>
      <PageHeader onClose={onClose} leaveTestID="close-button" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View
          testID="success-ring"
          accessibilityRole="image"
          accessibilityLabel="Session completed successfully"
          style={styles.orb}
        >
          <BreathingOrb size={120} tint="cool" />
        </View>

        {isQuiet ? null : (
          <Text style={[styles.word, { color: palette.sage[300], fontFamily: fontFamily.sansSemibold }]}>
            Well done
          </Text>
        )}
        <Text
          testID="hero-title"
          accessibilityRole="header"
          style={[styles.title, { color: palette.warm[50], fontFamily: fontFamily.display }]}
        >
          {sessionMinutes === 1 ? "That's 1 minute for yourself." : `That's ${sessionMinutes} minutes for yourself.`}
        </Text>
        <Text style={[styles.word, { color: palette.warm[200], fontFamily: fontFamily.sans }]}>
          {isSaved
            ? `You completed the ${sessionTitle}. It is saved in your history.`
            : `You completed the ${sessionTitle}. We couldn't save it in your history this time.`}
        </Text>

        {isQuiet ? null : (
          <View style={styles.figures}>
            {figures.map((figure) => (
              <GlassCard key={figure.id} style={styles.figure} testID={`stat-${figure.id}`}>
                <Text
                  testID={`stat-${figure.id}-value`}
                  style={[styles.value, { color: palette.warm[50], fontFamily: fontFamily.display }]}
                >
                  {String(figure.value)}
                </Text>
                <Text style={[styles.label, { color: palette.warm[200], fontFamily: fontFamily.sans }]}>
                  {figure.label}
                </Text>
              </GlassCard>
            ))}
          </View>
        )}

        <View style={styles.actions}>
          <Button
            testID="check-in-button"
            label="How do you feel now?"
            variant="primary"
            fullWidth
            onPress={onCheckIn}
            accessibilityLabel="How do you feel now?"
          />
          <TouchableOpacity testID="back-link" onPress={onBack} accessibilityRole="link" style={styles.back}>
            <Text style={[styles.word, { color: palette.aurora[300], fontFamily: fontFamily.sansMedium }]}>
              Back to practices
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  actions: { alignSelf: "stretch", gap: 8, marginTop: 24 },
  back: { alignItems: "center", justifyContent: "center", minHeight: 44 },
  figure: { flexBasis: 90, flexGrow: 1, gap: 4, padding: 12 },
  figures: { alignSelf: "stretch", flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 12 },
  label: { fontSize: 13, lineHeight: 18, textAlign: "center" },
  orb: { marginBottom: 8 },
  scroll: {
    alignItems: "center",
    alignSelf: "center",
    flexGrow: 1,
    gap: 12,
    justifyContent: "center",
    maxWidth: 480,
    padding: 20,
    width: "100%",
  },
  title: { fontSize: 32, lineHeight: 38, textAlign: "center" },
  value: { fontSize: 22, lineHeight: 28, textAlign: "center" },
  word: { fontSize: 16, lineHeight: 23, textAlign: "center" },
});

export default SessionCompleteScreen;
