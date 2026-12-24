/** Switching the app lock on and off. */
import React, { useState } from "react";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";
import { ToggleRow } from "@/shared/components/molecules/forms/ToggleRow";
import { isPin, PIN_MAX, PIN_MIN } from "@/shared/lock/pin";
import { logSilentFailure } from "@/shared/utils/logSilentFailure";
import { AuthForm, FormMessage } from "../components/AuthForm";
import { describeWrongPin } from "./LockScreen";

export interface AppLockScreenProps {
  isOn: boolean;
  onTurnOn: (pin: string) => Promise<void>;
  onTurnOff: (pin: string) => Promise<{ ok: true } | { ok: false; waitMs: number }>;
  onLockNow: () => void;
  /** Left out where the device has neither fingerprint nor face. */
  biometrics?: { isOn: boolean; onChange: (isOn: boolean) => void };
  /** What someone has to do who forgets the PIN. */
  forgottenNote: string;
  onBack: () => void;
  onCrisisSupport: () => void;
}

export function AppLockScreen({
  isOn,
  onTurnOn,
  onTurnOff,
  onLockNow,
  biometrics,
  forgottenNote,
  onBack,
  onCrisisSupport,
}: AppLockScreenProps): React.ReactElement {
  const [pin, setPin] = useState("");
  const [repeated, setRepeated] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean }>();
  const fail = (text: string): void => setMessage({ isError: true, text });

  const submit = async (): Promise<void> => {
    if (isBusy) return;
    if (!isPin(pin)) {
      fail(`Use ${PIN_MIN} to ${PIN_MAX} digits.`);
      return;
    }
    if (!isOn && pin !== repeated) {
      fail("The two PINs are not the same.");
      return;
    }
    setIsBusy(true);
    try {
      if (isOn) {
        const result = await onTurnOff(pin);
        if (result.ok) setMessage({ isError: false, text: "The lock is off." });
        else fail(describeWrongPin(result.waitMs));
      } else {
        await onTurnOn(pin);
        setMessage({ isError: false, text: "The lock is on." });
      }
    } catch (error) {
      logSilentFailure("lock.change", error);
      fail("We couldn't save that. Please try again.");
    } finally {
      setPin("");
      setRepeated("");
      setIsBusy(false);
    }
  };

  return (
    <AuthForm
      testID="app-lock-screen"
      label="App lock"
      headline={isOn ? "Solace is locked with a PIN" : "Lock Solace with a PIN"}
      subtitle={`Asked for when you open Solace, and after two minutes away from it. It keeps out someone who picks up this device. It does not encrypt what is saved here. ${forgottenNote}`}
      onBack={onBack}
      onCrisisSupport={onCrisisSupport}
    >
      {message && !message.isError ? <FormMessage>{message.text}</FormMessage> : null}
      {isOn ? (
        <Button testID="lock-now-button" label="Lock now" fullWidth onPress={onLockNow} />
      ) : null}
      {isOn && biometrics ? (
        <ToggleRow
          testID="biometrics-toggle"
          label="Fingerprint or face"
          description="Quicker than the PIN, which still works."
          value={biometrics.isOn}
          onValueChange={biometrics.onChange}
        />
      ) : null}
      <GlassInput
        testID="pin"
        value={pin}
        onChangeText={setPin}
        placeholder={isOn ? "PIN, to switch the lock off" : "New PIN"}
        iconName="lock"
        secureTextEntry
        keyboardType="number-pad"
        maxLength={PIN_MAX}
        errorText={message?.isError ? message.text : undefined}
        accessibilityLabel={isOn ? "PIN, to switch the lock off" : "New PIN"}
        onSubmitEditing={() => void submit()}
      />
      {isOn ? null : (
        <GlassInput
          testID="pin-again"
          value={repeated}
          onChangeText={setRepeated}
          placeholder="The same PIN again"
          iconName="lock"
          secureTextEntry
          keyboardType="number-pad"
          maxLength={PIN_MAX}
          accessibilityLabel="The same PIN again"
          onSubmitEditing={() => void submit()}
        />
      )}
      <Button
        testID="lock-submit-button"
        label={isOn ? "Switch the lock off" : "Switch the lock on"}
        variant={isOn ? "outline" : "primary"}
        fullWidth
        loading={isBusy}
        onPress={() => void submit()}
      />
    </AuthForm>
  );
}
