/** What the app is made of, and on which terms. */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { loadLicenses, type Licenses } from "@/shared/content/licenses";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";

export interface LicensesScreenProps {
  onBack: () => void;
}

export function LicensesScreen({ onBack }: LicensesScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const [list, setList] = React.useState<Licenses>();
  const [hasFailed, setHasFailed] = React.useState(false);
  const [open, setOpen] = React.useState<string>();

  const load = React.useCallback(() => {
    setHasFailed(false);
    loadLicenses().then(setList, () => setHasFailed(true));
  }, []);
  React.useEffect(load, [load]);

  const plain = { color: palette.warm[200], fontFamily: typography.fontFamily.sans };

  return (
    <ScreenContainer testID="licenses-screen" backgroundColor={palette.midnight[950]}>
      <PageHeader
        title="Licenses"
        subtitle="Solace uses the work of others. Choose a name to read its license."
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
      {hasFailed ? (
        <>
          <Text accessibilityLiveRegion="polite" style={[styles.name, plain]}>
            We couldn&apos;t load the list. Check your connection.
          </Text>
          <Button label="Try again" variant="secondary" onPress={load} />
        </>
      ) : null}
      {!list && !hasFailed ? <Text style={plain}>Loading…</Text> : null}
      <View>
        {list?.packages.map(({ license, name, text, version }) => {
          const id = `${name} ${version}`.trim();
          const isOpen = open === id;
          return (
            <View key={id} style={[styles.entry, { borderColor: palette.midnight[700] }]}>
              <TouchableOpacity
                testID={`license-${name}`}
                accessibilityRole="button"
                aria-expanded={isOpen}
                onPress={() => setOpen(isOpen ? undefined : id)}
                style={styles.row}
              >
                <Text style={[styles.name, plain, { color: palette.warm[50] }]}>{id}</Text>
                <Text style={[styles.kind, plain]}>{license}</Text>
              </TouchableOpacity>
              {isOpen ? (
                <Text selectable style={[styles.text, plain]}>
                  {list.texts[text]}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  entry: { borderBottomWidth: 1 },
  kind: { fontSize: 14 },
  name: { flexShrink: 1, fontSize: 16, lineHeight: 23 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    minHeight: 48,
    paddingVertical: 8,
  },
  scroll: { gap: 12, paddingBottom: 32, paddingHorizontal: 20 },
  text: { fontSize: 14, lineHeight: 20, paddingBottom: 16 },
});

export default LicensesScreen;
