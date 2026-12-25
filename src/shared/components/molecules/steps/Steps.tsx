/** For pages that come one after the other: how far along, and the way on. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yValue } from "@/shared/utils/a11y";

export function StepProgress({
  step,
  total,
  word = "Step",
  testID = "step-progress",
}: {
  step: number;
  total: number;
  word?: string;
  testID?: string;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  const words = `${word} ${step} of ${total}`;
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={words}
      {...a11yValue({ min: 0, max: total, now: step })}
      style={styles.progress}
    >
      <Text
        style={{
          color: palette.warm[200],
          fontFamily: typography.fontFamily.sansMedium,
          fontSize: 14,
        }}
      >
        {words}
      </Text>
      {/* The borders are what high-contrast modes still draw. */}
      <View style={[styles.track, { backgroundColor: palette.midnight[700] }]}>
        <View
          testID={`${testID}-fill`}
          style={[
            styles.fill,
            {
              borderColor: palette.sage[300],
              width: `${(step / total) * 100}%`,
            },
          ]}
        />
      </View>
    </View>
  );
}

/** The main button, in the same place on every page, and under it the way past. */
export function FlowFooter({
  children,
  skip,
}: {
  children: React.ReactNode;
  skip?: {
    label: string;
    onPress: () => void;
    accessibilityLabel?: string;
    testID?: string;
  };
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View style={styles.footer}>
      {children}
      {skip ? (
        <TouchableOpacity
          testID={skip.testID ?? "skip-link"}
          onPress={skip.onPress}
          accessibilityRole="button"
          accessibilityLabel={skip.accessibilityLabel ?? skip.label}
          style={styles.skip}
        >
          <Text
            style={{
              color: palette.warm[200],
              fontFamily: typography.fontFamily.sansMedium,
              fontSize: 16,
            }}
          >
            {skip.label}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/** For the main button of a footer. */
export function MainButton(
  props: Omit<React.ComponentProps<typeof Button>, "size" | "fullWidth">,
): React.ReactElement {
  return <Button size="lg" fullWidth {...props} />;
}

const styles = StyleSheet.create({
  fill: { borderTopWidth: 6, height: 6 },
  footer: {
    alignSelf: "center",
    gap: 4,
    maxWidth: 480,
    paddingBottom: 16,
    paddingHorizontal: 20,
    paddingTop: 8,
    width: "100%",
  },
  progress: { gap: 8 },
  skip: { alignItems: "center", justifyContent: "center", minHeight: 44 },
  track: { borderRadius: shape.pill, height: 6, overflow: "hidden" },
});
