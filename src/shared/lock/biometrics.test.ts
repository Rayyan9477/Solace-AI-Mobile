/** Fingerprint and face on phones, with the system's part imitated. */
import * as LocalAuthentication from "expo-local-authentication";

import { askBiometrics, hasBiometrics } from "./biometrics";

jest.mock("expo-local-authentication", () => ({
  authenticateAsync: jest.fn(),
  hasHardwareAsync: jest.fn(),
  isEnrolledAsync: jest.fn(),
}));

const phone = LocalAuthentication as jest.Mocked<typeof LocalAuthentication>;

it.each([
  [true, true, true],
  [true, false, false],
  [false, true, false],
])("with a reader %s and a finger saved %s, offers it: %s", async (reader, saved, offered) => {
  phone.hasHardwareAsync.mockResolvedValue(reader);
  phone.isEnrolledAsync.mockResolvedValue(saved);
  expect(await hasBiometrics()).toBe(offered);
});

it("asks without letting the phone's passcode stand in for the app's PIN", async () => {
  phone.authenticateAsync.mockResolvedValue({ success: true });
  expect(await askBiometrics()).toBe(true);
  expect(phone.authenticateAsync).toHaveBeenCalledWith(
    expect.objectContaining({ cancelLabel: "Use PIN", disableDeviceFallback: true }),
  );
});

it("says no when the person cancels or is not recognised", async () => {
  phone.authenticateAsync.mockResolvedValue({ error: "user_cancel", success: false });
  expect(await askBiometrics()).toBe(false);
});
