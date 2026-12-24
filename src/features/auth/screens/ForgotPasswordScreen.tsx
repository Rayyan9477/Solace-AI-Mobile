/** Asking for a link to choose a new password. */
import React, { useState } from "react";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";
import { AuthForm, FormMessage } from "../components/AuthForm";
import { emailProblem } from "./signInValidation";

export interface ForgotPasswordScreenProps {
  onBack: () => void;
  onSubmit: (email: string) => void;
  onCrisisSupport: () => void;
  loading?: boolean;
  message?: { text: string; isError: boolean };
}

export function ForgotPasswordScreen({
  onBack,
  onSubmit,
  onCrisisSupport,
  loading = false,
  message,
}: ForgotPasswordScreenProps): React.ReactElement {
  const [email, setEmail] = useState("");
  const [tried, setTried] = useState(false);
  const problem = emailProblem(email);

  const submit = (): void => {
    if (loading) return;
    setTried(true);
    if (!problem) onSubmit(email.trim());
  };

  return (
    <AuthForm
      testID="forgot-password-screen"
      headline="Forgot your password?"
      subtitle="It happens. Tell us your email address and we'll send a link to choose a new one."
      onBack={onBack}
      onCrisisSupport={onCrisisSupport}
    >
      <GlassInput
        testID="email"
        label="Email address"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        iconName="mail"
        keyboardType="email-address"
        autoComplete="email"
        errorText={tried ? problem : undefined}
        accessibilityLabel="Email address"
        onSubmitEditing={submit}
      />
      {message ? <FormMessage isError={message.isError}>{message.text}</FormMessage> : null}
      <Button
        testID="send-link-button"
        label="Send the link"
        size="lg"
        fullWidth
        loading={loading}
        onPress={submit}
      />
    </AuthForm>
  );
}

export default ForgotPasswordScreen;
