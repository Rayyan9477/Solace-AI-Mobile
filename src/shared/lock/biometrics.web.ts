/** Browsers have no plain fingerprint check, only passkeys tied to a server. */
export const hasBiometrics = async (): Promise<boolean> => false;
export const askBiometrics = async (): Promise<boolean> => false;
