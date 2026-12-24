/** Loads what a screen shows, and loads it again each time the screen returns. */
import React from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";

import { logSilentFailure } from "../../shared/utils/logSilentFailure";
import { useReadTrouble, useRepositories, type Repositories } from "../providers/RepositoryProvider";

/**
 * Screens stay mounted underneath the one on top. Loading only once meant that
 * after logging a mood and going back, the old numbers were still there.
 *
 * @param load - reads from the repositories
 * @param key - load again when this changes, e.g. which month is showing
 * @returns the latest data, or null until the first load has finished
 */
export function useStoredData<T>(
  load: (repositories: Repositories) => Promise<T>,
  key?: string | number,
): T | null {
  const repositories = useRepositories();
  const { report } = useReadTrouble();
  const [data, setData] = React.useState<T | null>(null);
  const latestLoad = React.useRef(load);
  latestLoad.current = load;

  // Behind a dialog a page shows without having the focus. It loads once then,
  // and again when someone returns to it.
  const isFocused = useIsFocused();
  const [returns, setReturns] = React.useState(0);
  React.useEffect(() => {
    // Midnight may have passed meanwhile, or another tab saved something.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setReturns((count) => count + 1);
    });
    return () => subscription.remove();
  }, []);
  const loadedFor = React.useRef<unknown>(null);

  React.useEffect(() => {
    if (!repositories.isReady) {
      // Signed out or switching account: nothing of the last person's stays.
      setData(null);
      loadedFor.current = null;
      return undefined;
    }
    if (!isFocused && loadedFor.current === repositories) return undefined;
    let cancelled = false;
    latestLoad.current(repositories).then(
      (result) => {
        if (cancelled) return;
        loadedFor.current = repositories;
        report(false);
        setData(result);
      },
      (error: unknown) => {
        logSilentFailure("useStoredData", error);
        // Seen by whatever is still waiting. A page that has something keeps it.
        if (!cancelled) report(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repositories, key, report, isFocused, returns]);

  return data;
}
