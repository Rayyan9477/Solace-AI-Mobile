/** The numbers behind a chart, for whoever cannot or would rather not read it. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";

export interface ChartTableRow {
  readonly label: string;
  readonly value: string;
}

export interface ChartTableProps {
  readonly rows: readonly ChartTableRow[];
  /** What the list holds, for screen readers. */
  readonly label: string;
  readonly testID?: string;
}

export function ChartTable({
  rows,
  label,
  testID = "chart-table",
}: ChartTableProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const [isOpen, setIsOpen] = React.useState(false);
  return (
    <View testID={testID}>
      <TouchableOpacity
        testID={`${testID}-toggle`}
        onPress={() => setIsOpen((open) => !open)}
        accessibilityRole="button"
        {...a11yState({ expanded: isOpen }, "button")}
        style={styles.toggle}
      >
        <Text style={{ color: palette.aurora[300], fontFamily: typography.fontFamily.sansMedium }}>
          {isOpen ? "Hide the list" : "Show as a list"}
        </Text>
      </TouchableOpacity>
      {isOpen ? (
        <View accessibilityRole="list" accessibilityLabel={label}>
          {rows.map((row, index) => (
            <View
              key={`${row.label}-${index}`}
              role="listitem"
              style={[styles.row, { borderColor: palette.midnight[600] }]}
            >
              <Text style={{ color: palette.warm[200], fontFamily: typography.fontFamily.sans }}>
                {row.label}
              </Text>
              <Text style={{ color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium }}>
                {row.value}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 16,
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  toggle: { alignSelf: "flex-start", justifyContent: "center", minHeight: 44 },
});
