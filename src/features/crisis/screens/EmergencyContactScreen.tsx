/**
 * EmergencyContactScreen — cosmic v4.2 emergency contact form.
 *
 * Moved from `onboarding/screens/ProfileEmergencyContactScreen.tsx` during the
 * S9 crisis feature consolidation; previously stubbed as "Coming Soon". The
 * Sprint 14 audit (2026-05-18) implemented the real form so users can record
 * an emergency contact (name, relationship, phone) without leaving the
 * crisis flow. The data persists to the settings repository under the
 * `emergencyContact` key as a JSON object.
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";

import { palette } from "../../../shared/theme";
import { ScreenContainer } from "../../../shared/components/atoms/layout";
import { Button } from "@/shared/components/atoms/buttons/Button";
import { useRepositories } from "../../../app/providers/RepositoryProvider";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { PageHeader } from "@/shared/layout/PageHeader";
import { shape } from "@/shared/theme/shape";
import { a11yState } from "@/shared/utils/a11y";

const STORAGE_KEY = "emergencyContact";

interface EmergencyContact {
  readonly name: string;
  readonly relationship: string;
  readonly phone: string;
}

const DEFAULT_CONTACT: EmergencyContact = {
  name: "",
  relationship: "",
  phone: "",
};

const RELATIONSHIP_PRESETS = [
  "Parent",
  "Sibling",
  "Partner",
  "Friend",
  "Therapist",
  "Other",
] as const;

export interface EmergencyContactScreenProps {
  /** Moves on once saved, where this is one step of several. */
  onSaved?: () => void;
  onSkip?: () => void;
}

export function EmergencyContactScreen({
  onSaved,
  onSkip,
}: EmergencyContactScreenProps): React.ReactElement {
  const navigation = useNavigation();
  const { settings, isReady } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();

  const [contact, setContact] = useState<EmergencyContact>(DEFAULT_CONTACT);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  useEffect(() => {
    if (!isReady) return;
    let cancelled = false;
    void (async () => {
      const raw = await settings.getValue(STORAGE_KEY);
      if (cancelled || typeof raw !== "string") return;
      try {
        const parsed = JSON.parse(raw) as Partial<EmergencyContact>;
        setContact({
          name: parsed.name ?? "",
          relationship: parsed.relationship ?? "",
          phone: parsed.phone ?? "",
        });
      } catch {
        // Bad JSON — leave defaults so the user sees an empty form.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isReady, settings]);

  const handleSave = useCallback(async () => {
    if (!isReady || saving) return;
    setSaving(true);
    try {
      await settings.set({ key: STORAGE_KEY, value: JSON.stringify(contact) });
      setSavedAt(Date.now());
      onSaved?.();
    } catch (error) {
      // This used to be a bare `catch {}` commented "Persistence failure is
      // silent". On a crisis plan that is the worst place in the app to drop a
      // write quietly: the user believes their contact is recorded and it is
      // not. `savedAt` deliberately stays null so no confirmation appears.
      reportWriteFailure({
        operation: "settings.set(emergencyContact)",
        error,
        message: "We couldn't save your contact. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }, [contact, isReady, onSaved, reportWriteFailure, saving, settings]);

  const canSave =
    contact.name.trim().length > 0 && contact.phone.trim().length > 0;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.keyboardWrap}
    >
      <ScreenContainer
        testID="emergency-contact-screen"
        style={styles.container}
      >
        <PageHeader
          title="Someone you trust"
          onBack={onSkip ? undefined : () => navigation.goBack()}
          hideHelp={!!onSkip}
        />

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Nobody is told by itself, and nothing is encrypted: only what is true. */}
          <Text style={styles.body}>
            Who would you call on a hard day? You will find them on the page with
            people to talk to.
          </Text>
          <Text testID="storage-disclosure" style={styles.disclosure}>
            Saved only on this device. Solace never calls or messages anyone on
            your behalf.
          </Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              testID="name-input"
              style={styles.input}
              placeholder="Their full name"
              placeholderTextColor={palette.warm[500]}
              value={contact.name}
              onChangeText={(name) =>
                setContact((c) => ({ ...c, name }))
              }
              accessibilityLabel="Emergency contact name"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Relationship</Text>
            <View style={styles.chipRow}>
              {RELATIONSHIP_PRESETS.map((preset) => {
                const selected = contact.relationship === preset;
                return (
                  <TouchableOpacity
                    key={preset}
                    testID={`relationship-${preset.toLowerCase()}`}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() =>
                      setContact((c) => ({
                        ...c,
                        relationship: selected ? "" : preset,
                      }))
                    }
                    accessibilityRole="button"
                    {...a11yState({ selected }, "button")}
                    accessibilityLabel={`Relationship: ${preset}`}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {preset}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Phone</Text>
            <TextInput
              testID="phone-input"
              style={styles.input}
              placeholder="+1 (555) 000-0000"
              placeholderTextColor={palette.warm[500]}
              value={contact.phone}
              onChangeText={(phone) =>
                setContact((c) => ({ ...c, phone }))
              }
              keyboardType="phone-pad"
              accessibilityLabel="Emergency contact phone number"
            />
          </View>

          {savedAt != null && (
            <Text testID="saved-banner" style={styles.savedBanner}>
              Saved
            </Text>
          )}
        </ScrollView>

        <View style={styles.end}>
          <Button
            testID="save-button"
            label={saving ? "Saving…" : "Save"}
            accessibilityLabel="Save emergency contact"
            size="lg"
            fullWidth
            onPress={() => void handleSave()}
            disabled={!canSave || saving}
          />
          {onSkip ? (
            <Button testID="skip-button" label="Skip for now" variant="ghost" fullWidth onPress={onSkip} />
          ) : null}
        </View>

        {failureToast}
      </ScreenContainer>
    </KeyboardAvoidingView>
  );
}

export default EmergencyContactScreen;

const styles = StyleSheet.create({
  body: { color: palette.warm[100], fontFamily: "Inter_400Regular", fontSize: 16, lineHeight: 24 },
  chip: {
    borderColor: palette.midnight[600],
    borderRadius: shape.pill,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 18,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  chipSelected: { backgroundColor: palette.aurora[300], borderColor: palette.aurora[300] },
  chipText: { color: palette.warm[100], fontFamily: "Inter_500Medium", fontSize: 16 },
  chipTextSelected: { color: palette.midnight[950], fontFamily: "Inter_600SemiBold" },
  container: { flex: 1 },
  disclosure: { color: palette.warm[200], fontFamily: "Inter_400Regular", fontSize: 14, lineHeight: 20, marginTop: 8 },
  end: { gap: 8, paddingBottom: 16, paddingHorizontal: 20, paddingTop: 8 },
  fieldGroup: { marginTop: 24 },
  input: {
    backgroundColor: palette.midnight[800],
    borderColor: palette.midnight[600],
    borderRadius: shape.field,
    borderWidth: 1,
    color: palette.warm[50],
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    marginTop: 8,
    minHeight: 52,
    paddingHorizontal: 16,
  },
  keyboardWrap: { backgroundColor: palette.midnight[950], flex: 1 },
  label: { color: palette.warm[50], fontFamily: "Inter_600SemiBold", fontSize: 16, lineHeight: 22 },
  savedBanner: { color: palette.sage[300], fontFamily: "Inter_500Medium", fontSize: 16, marginTop: 16, textAlign: "center" },
  scroll: { paddingBottom: 24, paddingHorizontal: 20 },
});
