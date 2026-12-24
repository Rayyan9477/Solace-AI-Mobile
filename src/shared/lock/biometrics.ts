/** Fingerprint or face, on phones. */
import * as LocalAuthentication from "expo-local-authentication";

export async function hasBiometrics(): Promise<boolean> {
  return (
    (await LocalAuthentication.hasHardwareAsync()) &&
    (await LocalAuthentication.isEnrolledAsync())
  );
}

export async function askBiometrics(): Promise<boolean> {
  const { success } = await LocalAuthentication.authenticateAsync({
    cancelLabel: "Use PIN",
    // The app's own PIN is the other way in, not the phone's passcode.
    disableDeviceFallback: true,
    promptMessage: "Unlock Solace",
  });
  return success;
}
