/** Creating an account, and the "check your inbox" step after it. */
import React, { useState } from "react";
import { Text, TouchableOpacity } from "react-native";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";
import { useTheme } from "@/shared/theme/useTheme";
import { KeepSignedIn } from "../components/KeepSignedIn";
import { AuthForm, FormMessage, PasswordChecklist } from "../components/AuthForm";
import { isStrongEnough } from "../passwordRules";
import { emailProblem } from "./signInValidation";

export interface SignUpDetails {
  displayName: string;
  email: string;
  password: string;
  keep?: boolean;
}

export interface SignUpScreenProps {
  /** Asks whether to stay signed in. Left out where that is not a question. */
  keepSignedIn?: { initially: boolean };
  onSubmit: (details: SignUpDetails) => void;
  onSignIn: () => void;
  onBack: () => void;
  onCrisisSupport: () => void;
  loading?: boolean;
  errorMessage?: string;
  notice?: string;
}

export function SignUpScreen({
  keepSignedIn,
  onSubmit,
  onSignIn,
  onBack,
  onCrisisSupport,
  loading = false,
  errorMessage,
  notice,
}: SignUpScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [keep, setKeep] = useState(keepSignedIn?.initially);
  /** Problems show once someone has tried, not while they are still typing. */
  const [tried, setTried] = useState(false);

  const nameError = name.trim() ? undefined : "Enter a name, any you like";
  const emailError = emailProblem(email);
  const passwordError = isStrongEnough(password)
    ? undefined
    : "This password still needs something from the list";

  const submit = (): void => {
    if (loading) return;
    if (nameError || emailError || passwordError) {
      setTried(true);
      return;
    }
    onSubmit({ displayName: name.trim(), email: email.trim(), keep, password });
  };

  return (
    <AuthForm
      testID="sign-up-screen"
      label="Sign up"
      headline="Make a space of your own"
      subtitle="A name you like to be called, and an email address to come back with."
      onBack={onBack}
      onCrisisSupport={onCrisisSupport}
    >
      {notice ? <FormMessage>{notice}</FormMessage> : null}
      <GlassInput
        testID="name"
        value={name}
        onChangeText={setName}
        placeholder="What should we call you?"
        iconName="user"
        autoComplete="name"
        maxLength={100}
        errorText={tried ? nameError : undefined}
        accessibilityLabel="Your name"
        onSubmitEditing={submit}
      />
      <GlassInput
        testID="email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        iconName="mail"
        keyboardType="email-address"
        autoComplete="email"
        errorText={tried ? emailError : undefined}
        accessibilityLabel="Email address"
        onSubmitEditing={submit}
      />
      <GlassInput
        testID="password"
        value={password}
        onChangeText={setPassword}
        placeholder="Choose a password"
        iconName="lock"
        secureTextEntry
        autoComplete="new-password"
        errorText={tried ? passwordError : undefined}
        accessibilityLabel="New password"
        onSubmitEditing={submit}
      />
      <PasswordChecklist password={password} />
      {keep !== undefined ? <KeepSignedIn isOn={keep} onChange={setKeep} /> : null}
      {errorMessage ? <FormMessage isError>{errorMessage}</FormMessage> : null}
      <Button
        testID="sign-up-button"
        label="Create account"
        size="lg"
        fullWidth
        loading={loading}
        onPress={submit}
      />
      <TouchableOpacity
        testID="sign-in-link"
        onPress={onSignIn}
        accessibilityRole="link"
        style={{ alignItems: "center", justifyContent: "center", minHeight: 44 }}
      >
        <Text style={{ color: palette.warm[200], fontFamily: typography.fontFamily.sans }}>
          {"Already have an account? "}
          <Text style={{ color: palette.aurora[300] }}>Sign in</Text>
        </Text>
      </TouchableOpacity>
    </AuthForm>
  );
}

export interface CheckInboxScreenProps {
  email: string;
  onResend: () => void;
  onSignIn: () => void;
  onBack: () => void;
  onCrisisSupport: () => void;
  loading?: boolean;
  message?: { text: string; isError: boolean };
}

export function CheckInboxScreen({
  email,
  onResend,
  onSignIn,
  onBack,
  onCrisisSupport,
  loading = false,
  message,
}: CheckInboxScreenProps): React.ReactElement {
  return (
    <AuthForm
      testID="check-inbox-screen"
      label="Almost there"
      headline="Check your inbox"
      // Has to be true for a new address and for one that already has an account.
      subtitle={`We've written to ${email}. Follow the link in that email, then sign in. It can take a few minutes, and it may be in your spam folder.`}
      onBack={onBack}
      onCrisisSupport={onCrisisSupport}
    >
      {message ? <FormMessage isError={message.isError}>{message.text}</FormMessage> : null}
      <Button testID="sign-in-button" label="Sign in" size="lg" fullWidth onPress={onSignIn} />
      <Button
        testID="resend-button"
        label="Send the email again"
        variant="ghost"
        fullWidth
        loading={loading}
        onPress={onResend}
      />
    </AuthForm>
  );
}
