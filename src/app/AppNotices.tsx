/** Things true of the whole app right now, in a bar above every page. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useServiceStatus } from "../shared/platform/serviceStatus";
import { useIsOnline } from "../shared/platform/useIsOnline";
import { useTheme } from "../shared/theme/useTheme";
import { useAuth } from "./AuthContext";
import { useRepositories } from "./providers/RepositoryProvider";

export function AppNotices(): React.ReactElement | null {
  const { isAuthenticated, mode } = useAuth();
  const { failed, retry } = useRepositories();
  const isOnline = useIsOnline();
  const status = useServiceStatus();

  if (failed) {
    return (
      <Notice
        testID="storage-notice"
        text="Solace can't open its storage on this device, so nothing can be shown or saved. This happens in some private windows, or when the device is full. Crisis support still works."
        action={{ label: "Try again", onPress: retry }}
      />
    );
  }
  if (isOnline) return status ? <Notice testID="status-notice" text={status} /> : null;
  return (
    <Notice
      testID="offline-notice"
      text={
        mode === "demo"
          ? "You're offline. What you've saved is still here."
          : isAuthenticated
            ? "You're offline. Conversations need a connection. What you've saved on this device is still here."
            : "You're offline. Signing in needs a connection."
      }
    />
  );
}

function Notice({
  text,
  action,
  testID,
}: {
  text: string;
  action?: { label: string; onPress: () => void };
  testID: string;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      style={[
        styles.bar,
        { backgroundColor: palette.midnight[800], borderColor: palette.peach[300] },
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: palette.warm[100], fontFamily: typography.fontFamily.sans },
        ]}
      >
        {text}
      </Text>
      {action ? (
        <TouchableOpacity
          testID={`${testID}-action`}
          accessibilityRole="button"
          onPress={action.onPress}
          style={styles.action}
        >
          <Text
            style={{ color: palette.peach[300], fontFamily: typography.fontFamily.sansMedium }}
          >
            {action.label}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  action: { justifyContent: "center", minHeight: 44, paddingHorizontal: 8 },
  bar: {
    alignItems: "center",
    borderBottomWidth: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  text: { flexShrink: 1, fontSize: 14, lineHeight: 19 },
});
