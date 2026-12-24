/** Asks for the PIN, and says nothing about whose app this is. */
import React, { useState } from "react";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";
import { isPin, PIN_MAX, PIN_MIN } from "@/shared/lock/pin";
import { logSilentFailure } from "@/shared/utils/logSilentFailure";
import { AuthForm, FormMessage } from "../components/AuthForm";

type PinResult = { readonly ok: true } | { readonly ok: false; readonly waitMs: number };

export interface LockScreenProps {
  onTry: (pin: string) => Promise<PinResult>;
  onBiometrics?: () => void;
  /** The demo has no password to prove oneself with; there it erases. */
  canErase: boolean;
  onForgotten: () => Promise<void>;
  onCrisisSupport: () => void;
}

/** "in 30 seconds", "in 4 minutes". Rounded up, so that waiting is enough. */
export function describeWait(waitMs: number): string {
  const seconds = Math.ceil(waitMs / 1000);
  if (seconds <= 90) return `in ${seconds} seconds`;
  return `in ${Math.ceil(seconds / 60)} minutes`;
}

export const describeWrongPin = (waitMs: number): string =>
  waitMs > 0
    ? `That isn't it. You can try again ${describeWait(waitMs)}.`
    : "That isn't it. Please try again.";

export function LockScreen({
  onTry,
  onBiometrics,
  canErase,
  onForgotten,
  onCrisisSupport,
}: LockScreenProps): React.ReactElement {
  const [pin, setPin] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string>();
  const [hasForgotten, setHasForgotten] = useState(false);

  const attempt = async (work: () => Promise<void>): Promise<void> => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      await work();
    } catch (error) {
      logSilentFailure("lock", error);
      setMessage("Something went wrong on this device. Please try again.");
    } finally {
      setIsBusy(false);
    }
  };
  const submit = (): Promise<void> =>
    attempt(async () => {
      if (!isPin(pin)) {
        setMessage(`Your PIN has ${PIN_MIN} to ${PIN_MAX} digits.`);
        return;
      }
      const result = await onTry(pin);
      if (result.ok) return;
      setPin("");
      setMessage(describeWrongPin(result.waitMs));
    });

  if (hasForgotten) {
    return (
      <AuthForm
        testID="forgot-pin-screen"
        label="Locked"
        headline="Forgot your PIN?"
        subtitle={
          canErase
            ? "This is the demo, so there is no account to sign in to again. The only way back in is to erase everything saved on this device."
            : "Sign in again with your password. That switches the lock off, and nothing you saved is lost. You need a connection for it."
        }
        onBack={() => setHasForgotten(false)}
        onCrisisSupport={onCrisisSupport}
      >
        {message ? <FormMessage isError>{message}</FormMessage> : null}
        <Button
          testID="forgot-pin-confirm"
          label={canErase ? "Erase everything" : "Sign in again"}
          fullWidth
          loading={isBusy}
          onPress={() => void attempt(onForgotten)}
        />
      </AuthForm>
    );
  }
  return (
    <AuthForm
      testID="lock-screen"
      label="Locked"
      headline="Welcome back"
      subtitle="Enter your PIN to go on."
      onCrisisSupport={onCrisisSupport}
    >
      <GlassInput
        testID="pin"
        value={pin}
        onChangeText={setPin}
        placeholder="PIN"
        iconName="lock"
        secureTextEntry
        keyboardType="number-pad"
        maxLength={PIN_MAX}
        autoFocus
        errorText={message}
        accessibilityLabel="PIN"
        onSubmitEditing={() => void submit()}
      />
      <Button
        testID="unlock-button"
        label="Unlock"
        size="lg"
        fullWidth
        loading={isBusy}
        onPress={() => void submit()}
      />
      {onBiometrics ? (
        <Button
          testID="biometrics-button"
          label="Use fingerprint or face"
          variant="outline"
          fullWidth
          onPress={onBiometrics}
        />
      ) : null}
      <Button
        testID="forgot-pin-button"
        label="Forgot your PIN?"
        variant="ghost"
        fullWidth
        onPress={() => {
          setMessage(undefined);
          setHasForgotten(true);
        }}
      />
    </AuthForm>
  );
}

export function LockWaitScreen({
  failed,
  onRetry,
  onSignOut,
  onCrisisSupport,
}: {
  failed: boolean;
  onRetry: () => void;
  onSignOut?: () => void;
  onCrisisSupport: () => void;
}): React.ReactElement {
  return (
    <AuthForm
      testID="lock-wait-screen"
      label="Locked"
      headline={failed ? "Your PIN can't be checked" : "One moment"}
      subtitle={
        failed
          ? "Solace is locked, and can't open its storage on this device to check your PIN."
          : "Opening your diary."
      }
      onCrisisSupport={onCrisisSupport}
    >
      {failed ? (
        <>
          <Button testID="lock-retry-button" label="Try again" fullWidth onPress={onRetry} />
          {onSignOut ? (
            <Button
              testID="lock-sign-out-button"
              label="Sign out"
              variant="secondary"
              fullWidth
              onPress={onSignOut}
            />
          ) : null}
        </>
      ) : null}
    </AuthForm>
  );
}
