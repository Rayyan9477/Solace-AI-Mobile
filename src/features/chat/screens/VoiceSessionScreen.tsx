/**
 * Speaking with Solace (prototype 25).
 *
 * Everything heard and said is on the page in words as well: for whoever
 * cannot hear, and because speech is sometimes understood wrongly.
 */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { BracketLabel, ConcentricRings, WaveformBars } from "@/shared/components/primitives";
import { useTheme } from "@/shared/theme/useTheme";
import { useVoiceTalk, type VoicePhase } from "../useVoiceTalk";

export interface VoiceSessionScreenProps {
  isCovered: boolean;
  /** Resolves to the answer, or null when it did not go through. */
  onSend: (text: string) => Promise<string | null>;
  onSendAgain: () => Promise<string | null>;
  /** Heard, but not sent: help is for these words too. */
  onUnsent: (words: string) => void;
  /** Back to the keyboard, with what was said and not sent yet. */
  onType: (unsent: string) => void;
  onCrisisSupport?: () => void;
  replyNotice?: string;
}

const HEADLINES: Readonly<Record<VoicePhase, string>> = {
  checking: "One moment…",
  denied: "The microphone is off",
  downloading: "Downloading…",
  listening: "I’m listening…",
  needsDownload: "One download first",
  notHeard: "I couldn’t hear you",
  notSent: "That didn’t go through",
  paused: "Paused",
  speaking: "Solace",
  thinking: "Thinking…",
  unsupported: "Speaking isn’t possible here",
};

const EXPLANATIONS: Partial<Readonly<Record<VoicePhase, string>>> = {
  denied: "Allow it for Solace in the settings of your browser or phone, then try again.",
  downloading: "This can take a minute. It’s only needed once.",
  listening: "Take your time. When you stop for a moment, I’ll answer.",
  needsDownload:
    "To understand speech without sending it anywhere, this device needs a language pack. It’s downloaded once.",
  notHeard: "Something is wrong with the microphone or the speech recognition. You can try again, or type.",
  notSent: "What you said is in the conversation. You can send it again.",
  paused: "The microphone is off. Continue whenever you like.",
  unsupported:
    "This device can’t turn speech into words by itself, and we don’t send your voice to anyone who would. You can type instead.",
};

export function VoiceSessionScreen({
  isCovered,
  onSend,
  onSendAgain,
  onUnsent,
  onType,
  onCrisisSupport,
  replyNotice,
}: VoiceSessionScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { fontFamily } = typography;
  const talk = useVoiceTalk({ isCovered, onUnsent, send: onSend, sendAgain: onSendAgain });
  const { phase, reply, words } = talk;
  const isRunning = phase === "listening" || phase === "thinking" || phase === "speaking";
  const canContinue =
    phase === "paused" || phase === "denied" || phase === "notHeard" || phase === "notSent";
  const explanation = EXPLANATIONS[phase];
  const round = {
    backgroundColor: palette.midnight[800],
    borderColor: palette.midnight[600],
  };

  return (
    <ScreenContainer testID="voice-session-screen" backgroundColor={palette.midnight[950]}>
      <View style={styles.header}>
        <TouchableOpacity
          testID="type-instead-button"
          onPress={() => onType(words)}
          accessibilityRole="button"
          accessibilityLabel="Back to typing"
          style={[styles.small, round]}
        >
          <AppIcon name="x" size={18} color={palette.warm[100]} />
        </TouchableOpacity>
        <View style={{ alignItems: "center", flexShrink: 1 }}>
          <BracketLabel variant="muted">On this device only</BracketLabel>
          {replyNotice ? <BracketLabel variant="peach">{replyNotice}</BracketLabel> : null}
        </View>
        {onCrisisSupport ? (
          <TouchableOpacity
            testID="voice-support-button"
            onPress={onCrisisSupport}
            accessibilityRole="button"
            accessibilityLabel="Crisis support"
            style={[styles.small, round]}
          >
            <AppIcon name="phone" size={18} color={palette.peach[300]} />
          </TouchableOpacity>
        ) : (
          <View style={styles.small} />
        )}
      </View>

      <ScrollView contentContainerStyle={styles.center}>
        <View aria-hidden>
          <ConcentricRings size={168} tint="aurora" rings={3}>
            <View style={styles.avatar}>
              <LinearGradient
                colors={[palette.sage[300], palette.aurora[300], palette.lavender[300]]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <AppIcon
                name={phase === "listening" ? "mic" : "sparkles"}
                size={32}
                color={palette.midnight[950]}
              />
            </View>
          </ConcentricRings>
        </View>

        <Text
          testID="voice-headline"
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={[
            styles.headline,
            { color: palette.warm[50], fontFamily: fontFamily.displayItalic },
          ]}
        >
          {HEADLINES[phase]}
        </Text>

        {reply && phase !== "thinking" ? (
          <Text
            testID="voice-reply"
            style={[styles.said, { color: palette.warm[100], fontFamily: fontFamily.sans }]}
          >
            {reply}
          </Text>
        ) : null}
        {words ? (
          <Text
            testID="voice-words"
            style={[styles.said, { color: palette.aurora[300], fontFamily: fontFamily.sans }]}
          >
            {words}
          </Text>
        ) : explanation ? (
          <Text
            testID="voice-explanation"
            style={[styles.said, { color: palette.warm[400], fontFamily: fontFamily.sans }]}
          >
            {explanation}
          </Text>
        ) : null}

        <View aria-hidden style={styles.wave}>
          {phase === "listening" ? <WaveformBars count={28} width={240} height={40} active /> : null}
        </View>
      </ScrollView>

      <View style={styles.controls}>
        {phase === "needsDownload" ? (
          <Button testID="download-button" label="Download" onPress={talk.download} />
        ) : null}
        {isRunning || canContinue ? (
          <TouchableOpacity
            testID="voice-toggle-button"
            onPress={isRunning ? talk.pause : talk.resume}
            accessibilityRole="button"
            accessibilityLabel={
              isRunning ? "Pause" : phase === "notSent" ? "Send again" : "Continue speaking"
            }
            style={[styles.main, { backgroundColor: palette.peach[300] }]}
          >
            <AppIcon
              name={isRunning ? "pause" : phase === "notSent" ? "refresh-cw" : "mic"}
              size={28}
              color={palette.midnight[950]}
            />
          </TouchableOpacity>
        ) : null}
        <Button
          testID="keyboard-button"
          label="Type instead"
          variant="ghost"
          onPress={() => onType(words)}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: "center",
    borderRadius: 999,
    height: 96,
    justifyContent: "center",
    overflow: "hidden",
    width: 96,
  },
  center: { alignItems: "center", flexGrow: 1, gap: 16, justifyContent: "center", padding: 24 },
  controls: { alignItems: "center", gap: 8, paddingBottom: 24 },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  headline: { fontSize: 26, lineHeight: 34, textAlign: "center" },
  main: {
    alignItems: "center",
    borderRadius: 999,
    height: 68,
    justifyContent: "center",
    width: 68,
  },
  said: { fontSize: 16, lineHeight: 24, maxWidth: 480, textAlign: "center" },
  small: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  wave: { height: 40 },
});
