/** Side by side where there is room, one under the other where not. */
import React from "react";
import { StyleSheet, View } from "react-native";

import { useHasTwoColumns } from "@/shared/layout/layout";

export function Columns({
  left,
  right,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
}): React.ReactElement {
  const isTwo = useHasTwoColumns();
  return (
    <View style={[styles.both, isTwo && styles.row]}>
      <View style={[styles.column, isTwo && styles.half]}>{left}</View>
      <View style={[styles.column, isTwo && styles.half]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  both: { gap: 24 },
  column: { gap: 24 },
  half: { flex: 1 },
  row: { alignItems: "flex-start", flexDirection: "row" },
});
