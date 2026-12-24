/** Choosing a new password, from an emailed link or in Settings. */
import React, { useState } from "react";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";
import { AuthForm, FormMessage, PasswordChecklist } from "../components/AuthForm";
import { isStrongEnough } from "../passwordRules";

export interface NewPasswordScreenProps {
  /** `current` is empty unless {@link askForCurrent} is set. */
  onSubmit: (next: string, current: string) => void;
  onBack: () => void;
  onCrisisSupport: () => void;
  /** Asks for the old password as well. */
  askForCurrent?: boolean;
  loading?: boolean;
  errorMessage?: string;
}

export function NewPasswordScreen({
  onSubmit,
  onBack,
  onCrisisSupport,
  askForCurrent = false,
  loading = false,
  errorMessage,
}: NewPasswordScreenProps): React.ReactElement {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [tried, setTried] = useState(false);
  const currentError =
    askForCurrent && !current ? "Enter the password you use now" : undefined;
  const nextError = !isStrongEnough(next)
    ? "This password still needs something from the list"
    : askForCurrent && next === current
      ? "That is the password you have now"
      : undefined;

  const submit = (): void => {
    if (loading) return;
    setTried(true);
    if (!currentError && !nextError) onSubmit(next, current);
  };

  return (
    <AuthForm
      testID="new-password-screen"
      label="Password"
      headline="Choose a new password"
      subtitle="You'll be signed out on your other devices."
      onBack={onBack}
      onCrisisSupport={onCrisisSupport}
    >
      {askForCurrent ? (
        <GlassInput
          testID="current-password"
          value={current}
          onChangeText={setCurrent}
          placeholder="Current password"
          iconName="lock"
          secureTextEntry
          autoComplete="current-password"
          errorText={tried ? currentError : undefined}
          accessibilityLabel="Current password"
          onSubmitEditing={submit}
        />
      ) : null}
      <GlassInput
        testID="new-password"
        value={next}
        onChangeText={setNext}
        placeholder="New password"
        iconName="lock"
        secureTextEntry
        autoComplete="new-password"
        errorText={tried ? nextError : undefined}
        accessibilityLabel="New password"
        onSubmitEditing={submit}
      />
      <PasswordChecklist password={next} />
      {errorMessage ? <FormMessage isError>{errorMessage}</FormMessage> : null}
      <Button
        testID="save-password-button"
        label="Save new password"
        size="lg"
        fullWidth
        loading={loading}
        onPress={submit}
      />
    </AuthForm>
  );
}
