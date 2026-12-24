/** The first onboarding step: what to call someone. */
import React, { useState } from "react";

import { AuthForm } from "@/features/auth/components/AuthForm";
import { Button } from "@/shared/components/atoms/buttons/Button";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";

export interface NameScreenProps {
  initialName: string;
  onContinue: (name: string) => void;
  onSkip: () => void;
  onCrisisSupport: () => void;
}

export function NameScreen({
  initialName,
  onContinue,
  onSkip,
  onCrisisSupport,
}: NameScreenProps): React.ReactElement {
  const [name, setName] = useState(initialName);
  const isEmpty = name.trim().length === 0;
  const submit = (): void => {
    if (!isEmpty) onContinue(name.trim());
  };
  return (
    <AuthForm
      testID="name-screen"
      label="Welcome"
      headline="What should we call you?"
      subtitle="A first name or a nickname. Only you will see it."
      onCrisisSupport={onCrisisSupport}
    >
      <GlassInput
        testID="name"
        value={name}
        onChangeText={setName}
        placeholder="Your name"
        iconName="user"
        autoComplete="name"
        maxLength={60}
        accessibilityLabel="Your name"
        onSubmitEditing={submit}
      />
      <Button
        testID="continue-button"
        label="Continue"
        size="lg"
        fullWidth
        disabled={isEmpty}
        onPress={submit}
      />
      <Button testID="skip-button" label="Skip" variant="ghost" fullWidth onPress={onSkip} />
    </AuthForm>
  );
}
