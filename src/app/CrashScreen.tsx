/**
 * What shows when a page breaks.
 *
 * @description Uses nothing from the rest of the app (no theme, no icons, no
 *   navigation), because any of those may be what broke. The way to a person
 *   has to be on this page for the same reason.
 */
import React from "react";
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { palette } from "../shared/theme";
import { logSilentFailure } from "../shared/utils/logSilentFailure";
import { shape } from "@/shared/theme/shape";

const HELP = [
  { id: "emergency", label: "In danger right now: call 911 or your local emergency number", url: "tel:911" },
  { id: "call", label: "Call 988", url: "tel:988" },
  { id: "text", label: "Text HOME to 741741", url: "sms:741741?&body=HOME" },
  { id: "find", label: "Find a helpline in your country", url: "https://findahelpline.com" },
] as const;

export function CrashScreen({ onRetry }: { onRetry: () => void }): React.ReactElement {
  return (
    <TroubleScreen
      testID="crash-screen"
      title="Something went wrong on this page"
      text="It isn't anything you did. What you saved before is still there. The last thing you were typing may not be."
      onRetry={onRetry}
    />
  );
}

/** Something does not work, with a way to try again and one to a person. */
export function TroubleScreen({
  testID,
  title,
  text,
  onRetry,
}: {
  testID: string;
  title: string;
  text: string;
  onRetry: () => void;
}): React.ReactElement {
  return (
    <ScrollView
      testID={testID}
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.text}>
        {text}
      </Text>
      <TouchableOpacity
        testID="crash-retry"
        accessibilityRole="button"
        onPress={onRetry}
        style={styles.retry}
      >
        <Text style={styles.retryText}>Try again</Text>
      </TouchableOpacity>
      <View style={styles.help}>
        <Text accessibilityRole="header" style={styles.helpTitle}>
          If you need someone right now
        </Text>
        {HELP.map(({ id, label, url }) => (
          <TouchableOpacity
            key={id}
            testID={`crash-help-${id}`}
            accessibilityRole="link"
            onPress={() => {
              Linking.openURL(url).catch((error: unknown) =>
                logSilentFailure("Linking.openURL", error, { resource: id }),
              );
            }}
            style={styles.helpRow}
          >
            <Text selectable style={styles.helpText}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

/** Keeps a page that breaks from taking the rest of the app with it. */
export class CrashBoundary extends React.Component<
  { children: React.ReactNode },
  { hasCrashed: boolean }
> {
  override state = { hasCrashed: false };

  static getDerivedStateFromError(): { hasCrashed: boolean } {
    return { hasCrashed: true };
  }

  override componentDidCatch(error: unknown): void {
    logSilentFailure("render", error);
  }

  override render(): React.ReactNode {
    if (!this.state.hasCrashed) return this.props.children;
    return <CrashScreen onRetry={() => this.setState({ hasCrashed: false })} />;
  }
}

const styles = StyleSheet.create({
  content: {
    alignSelf: "center",
    flexGrow: 1,
    gap: 16,
    justifyContent: "center",
    maxWidth: 480,
    padding: 24,
    width: "100%",
  },
  help: { borderColor: palette.midnight[600], borderTopWidth: 1, marginTop: 16, paddingTop: 16 },
  helpRow: { justifyContent: "center", minHeight: 44 },
  helpText: { color: palette.peach[300], fontSize: 16 },
  helpTitle: { color: palette.warm[50], fontSize: 16, fontWeight: "600" },
  retry: {
    alignItems: "center",
    backgroundColor: palette.sage[300],
    borderRadius: shape.pill,
    justifyContent: "center",
    minHeight: 52,
  },
  retryText: { color: palette.midnight[950], fontSize: 16, fontWeight: "600" },
  screen: { backgroundColor: palette.midnight[950], flex: 1 },
  text: { color: palette.warm[200], fontSize: 16, lineHeight: 24 },
  title: { color: palette.warm[50], fontSize: 26, lineHeight: 32 },
});
