/** The first onboarding step: what to call someone. */
import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";

import { AuthForm } from "@/features/auth/components/AuthForm";
import { MainButton } from "@/shared/components/molecules/steps/Steps";
import { useTheme } from "@/shared/theme/useTheme";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";

export interface NameScreenProps {
  initialName: string;
  onContinue: (name: string) => void;
  onSkip: () => void;
}

export function NameScreen({
  initialName,
  onContinue,
  onSkip,
}: NameScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const [name, setName] = useState(initialName);
  const isEmpty = name.trim().length === 0;
  const submit = (): void => {
    if (!isEmpty) onContinue(name.trim());
  };
  return (
    <AuthForm
      testID="name-screen"
      headline="What should we call you?"
      subtitle="A first name or a nickname. Only you will see it."
      footer={
        <>
          <MainButton testID="continue-button" label="Continue" disabled={isEmpty} onPress={submit} />
          <TouchableOpacity testID="skip-button" accessibilityRole="button" onPress={onSkip} style={styles.skip}>
            <Text style={{ color: palette.warm[200], fontFamily: typography.fontFamily.sansMedium, fontSize: 16 }}>
              Skip
            </Text>
          </TouchableOpacity>
        </>
      }
    >
      <GlassInput
        testID="name"
        label="Your name"
        value={name}
        onChangeText={setName}
        iconName="user"
        autoComplete="name"
        maxLength={60}
        accessibilityLabel="Your name"
        onSubmitEditing={submit}
      />
    </AuthForm>
  );
}

const styles = StyleSheet.create({
  skip: { alignItems: "center", justifyContent: "center", minHeight: 44 },
});
