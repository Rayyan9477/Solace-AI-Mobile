/**
 * ServiceNotice — says that the service failed, with a way forward.
 *
 * @description Used wherever the app depends on the backend. It always offers
 *   crisis support, because the person reading "we couldn't reach Solace" may
 *   have opened the app for help and just lost the thing they were relying on.
 */

import React from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { shape } from "@/shared/theme/shape";

export interface ServiceNoticeProps {
  readonly message: string;
  readonly onCrisisSupport: () => void;
  readonly onRetry?: () => void;
  readonly testID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

export function ServiceNotice({
  message,
  onCrisisSupport,
  onRetry,
  testID = "service-notice",
  style,
}: ServiceNoticeProps): React.ReactElement {
  const { palette } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        styles.container,
        {
          backgroundColor: palette.midnight[800],
          borderColor: palette.peach[300],
        },
        style,
      ]}
    >
      <Text
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={[styles.message, { color: palette.warm[50] }]}
      >
        {message}
      </Text>
      <View style={styles.actions}>
        {onRetry ? (
          <TouchableOpacity
            testID={`${testID}-retry`}
            style={styles.action}
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel="Try again"
          >
            <Text style={[styles.actionText, { color: palette.sage[300] }]}>
              Try again
            </Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          testID={`${testID}-crisis`}
          style={styles.action}
          onPress={onCrisisSupport}
          accessibilityRole="button"
          accessibilityLabel="Crisis support"
          accessibilityHint="Opens phone and text lines you can reach right now"
        >
          <Text style={[styles.actionText, { color: palette.peach[300] }]}>
            Crisis support
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  action: {
    justifyContent: "center",
    minHeight: 44,
    paddingRight: 24,
  },
  actionText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  container: {
    borderRadius: shape.field,
    borderWidth: 1,
    marginHorizontal: 16,
    marginVertical: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  message: {
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    lineHeight: 23,
  },
});
