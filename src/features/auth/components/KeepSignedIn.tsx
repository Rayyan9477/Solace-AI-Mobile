/** Whether a browser stays signed in after it is closed. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

export function KeepSignedIn({
  isOn,
  onChange,
}: {
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <TouchableOpacity
      testID="keep-signed-in"
      onPress={() => onChange(!isOn)}
      accessibilityRole="checkbox"
      accessibilityLabel="Keep me signed in on this device. Only on a device nobody else uses."
      {...a11yState({ checked: isOn }, "checkbox")}
      style={styles.row}
    >
      <View
        style={[
          styles.box,
          {
            backgroundColor: isOn ? palette.sage[300] : "transparent",
            borderColor: isOn ? palette.sage[300] : palette.warm[400],
          },
        ]}
      >
        {isOn ? <AppIcon name="check" size={16} color={palette.midnight[950]} /> : null}
      </View>
      <View style={styles.text}>
        <Text style={{ color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium }}>
          Keep me signed in on this device
        </Text>
        <Text style={{ color: palette.warm[200], fontFamily: typography.fontFamily.sans, fontSize: 14 }}>
          Opens your diary without a connection too. Only on a device nobody else uses.
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    borderRadius: shape.mark,
    borderWidth: 1.5,
    height: 24,
    justifyContent: "center",
    width: 24,
  },
  row: { alignItems: "flex-start", flexDirection: "row", gap: 12, minHeight: 44, paddingVertical: 4 },
  text: { flex: 1, gap: 2 },
});
