/** Things true of the whole app right now, in a bar above every page. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { handOverFile } from "../shared/platform/handOverFile";
import { useServiceStatus } from "../shared/platform/serviceStatus";
import { useIsOnline } from "../shared/platform/useIsOnline";
import { useTheme } from "../shared/theme/useTheme";
import { formatDay } from "../shared/utils/dates";
import { useAuth } from "./AuthContext";
import { useRepositories } from "./providers/RepositoryProvider";

/** Then someone on a slow connection wonders whether anything happens. */
const SLOW_MS = 6_000;

export function AppNotices(): React.ReactElement | null {
  const { isAuthenticated, mode } = useAuth();
  const { failed, forgetDamaged, isOpening, recovery, retry } = useRepositories();
  const isSlow = useIsStill(isOpening ?? false, SLOW_MS);
  const isOnline = useIsOnline();
  const status = useServiceStatus();

  if (failed) {
    return (
      <Notice
        testID="storage-notice"
        text="Solace can't open your diary right now, so nothing can be shown or saved. A private window, a full device or a bad connection can be the reason. Help still works."
        actions={[{ label: "Try again", onPress: retry }]}
      />
    );
  }
  if (recovery) {
    return (
      <Notice
        testID="recovery-notice"
        text={
          recovery.from === null
            ? "Your diary on this device was damaged and could not be read. A new, empty one has been started."
            : `Your diary on this device was damaged. This is the copy from ${formatDay(recovery.from).replace(/^(To|Yester)day$/, (day) => day.toLowerCase())}. What you wrote after that may be missing.`
        }
        actions={[
          {
            label: "Keep the damaged file",
            onPress: () => void handOverFile("solace-damaged-diary.db", recovery.damaged),
          },
          { label: "OK", onPress: () => void forgetDamaged?.() },
        ]}
      />
    );
  }
  if (isSlow) {
    return (
      <Notice
        testID="opening-notice"
        text="Your diary is still opening. What you save now is kept as soon as it is ready, so please leave this page open."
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

/** Whether something has been so for a while. */
function useIsStill(isSo: boolean, forMs: number): boolean {
  const [isStill, setIsStill] = React.useState(false);
  React.useEffect(() => {
    setIsStill(false);
    if (!isSo) return undefined;
    const timer = setTimeout(() => setIsStill(true), forMs);
    return () => clearTimeout(timer);
  }, [forMs, isSo]);
  return isSo && isStill;
}

function Notice({
  text,
  actions = [],
  testID,
}: {
  text: string;
  actions?: readonly { label: string; onPress: () => void }[];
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
      {actions.map((action, index) => (
        <TouchableOpacity
          key={action.label}
          testID={index === actions.length - 1 ? `${testID}-action` : `${testID}-other`}
          accessibilityRole="button"
          onPress={action.onPress}
          style={styles.action}
        >
          <Text
            style={{ color: palette.peach[300], fontFamily: typography.fontFamily.sansSemibold, fontSize: 15 }}
          >
            {action.label}
          </Text>
        </TouchableOpacity>
      ))}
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
  text: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
});
