/** What the app is made of, and on which terms. */
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { AuthForm, FormMessage } from "@/features/auth/components/AuthForm";
import { loadLicenses, type Licenses } from "@/shared/content/licenses";
import { useTheme } from "@/shared/theme/useTheme";

export interface LicensesScreenProps {
  onBack: () => void;
  onCrisisSupport: () => void;
}

export function LicensesScreen({ onBack, onCrisisSupport }: LicensesScreenProps): React.ReactElement {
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
    <AuthForm
      testID="licenses-screen"
      label="Licenses"
      headline="Software we build on"
      subtitle="Solace uses the work of others. Choose a name to read its license."
      onBack={onBack}
      onCrisisSupport={onCrisisSupport}
    >
      {hasFailed ? (
        <>
          <FormMessage isError>We couldn't load the list. Check your connection.</FormMessage>
          <TouchableOpacity accessibilityRole="button" onPress={load} style={styles.row}>
            <Text style={[styles.name, plain]}>Try again</Text>
          </TouchableOpacity>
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
    </AuthForm>
  );
}

const styles = StyleSheet.create({
  entry: { borderBottomWidth: 1 },
  kind: { fontSize: 12 },
  name: { flexShrink: 1, fontSize: 14 },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    minHeight: 48,
    paddingVertical: 8,
  },
  text: { fontSize: 12, lineHeight: 18, paddingBottom: 16 },
});

export default LicensesScreen;
