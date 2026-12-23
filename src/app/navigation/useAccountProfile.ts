/** Who the app thinks is using it, the same on every screen. */
import React from "react";

import { useAuth } from "../AuthContext";
import { useStoredData } from "./useStoredData";

/** Where the name given during onboarding is kept. */
export const PROFILE_KEYS = {
  name: "profile.name",
  email: "profile.email",
} as const;

export interface AccountProfile {
  readonly name?: string;
  readonly email?: string;
}

/** @returns the profile, or null while it is still being read */
export function useAccountProfile(): AccountProfile | null {
  const { user } = useAuth();
  const stored = useStoredData<AccountProfile>(async ({ settings }) => {
    const [name, email] = await Promise.all([
      settings.getValue(PROFILE_KEYS.name),
      settings.getValue(PROFILE_KEYS.email),
    ]);
    return { name: name ?? undefined, email: email ?? undefined };
  });

  // The account the user signed in to wins over anything typed locally.
  return React.useMemo(
    () => (user ? { name: user.displayName, email: user.email } : stored),
    [stored, user],
  );
}
