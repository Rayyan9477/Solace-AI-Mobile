/** Back to the same page after a session that ended by itself. */
import React from "react";
import { NavigationContainerRefContext, type NavigationState } from "@react-navigation/native";

interface Place {
  readonly owner: string;
  readonly state: NavigationState;
}

/**
 * Someone in the middle of something signs in again and goes on there, with
 * what they were writing. Signing out by choice, or as someone else, starts at
 * Home. In memory only.
 *
 * @param owner - who is in the app, or `undefined` while nobody is
 * @param hasExpired - the session ended without anyone asking for it
 */
export function useSamePlace(owner: string | undefined, hasExpired: boolean): void {
  const root = React.useContext(NavigationContainerRefContext);
  const place = React.useRef<Place | null>(null);

  React.useEffect(() => {
    if (!root || !owner) return undefined;
    const last = place.current;
    place.current = null;
    if (last?.owner === owner) root.resetRoot(last.state);
    const remember = (): void => {
      const state = root.getRootState();
      // While someone is being signed out, this is already the sign-in page.
      if (state?.routes[0]?.name === "MainFlow") place.current = { owner, state };
    };
    remember();
    return root.addListener("state", remember);
  }, [owner, root]);

  React.useEffect(() => {
    if (!owner && !hasExpired) place.current = null;
  }, [hasExpired, owner]);
}
