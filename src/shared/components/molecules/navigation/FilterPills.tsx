/** Which part of a list to show: one of a few, with how many there are of each. */
import React from "react";
import { StyleSheet, View } from "react-native";

import { Chip } from "@/shared/components/primitives/Chip";
import { useHaptic } from "@/shared/hooks/useHaptic";

export interface FilterPill {
  id: string;
  label: string;
  /** Shown as "(3)". */
  count?: number;
}

export interface FilterPillsProps {
  pills: FilterPill[];
  activeId: string;
  onChange: (id: string) => void;
  testID?: string;
}

export function FilterPills({ pills, activeId, onChange, testID }: FilterPillsProps): React.ReactElement {
  const haptic = useHaptic();
  return (
    // They wrap: what scrolls sideways is found by few.
    <View testID={testID} accessibilityRole="tablist" style={styles.row}>
      {pills.map(({ count, id, label }) => (
        <Chip
          key={id}
          role="tab"
          label={count === undefined ? label : `${label} (${count})`}
          accessibilityLabel={count === undefined ? label : `${label}, ${count} items`}
          selected={id === activeId}
          onPress={() => {
            haptic.light();
            onChange(id);
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
