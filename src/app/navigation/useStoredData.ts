/** Loads what a screen shows, and loads it again each time the screen returns. */
import React from "react";
import { useFocusEffect } from "@react-navigation/native";

import { logSilentFailure } from "../../shared/utils/logSilentFailure";
import { useRepositories, type Repositories } from "../providers/RepositoryProvider";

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
  const [data, setData] = React.useState<T | null>(null);
  const latestLoad = React.useRef(load);
  latestLoad.current = load;

  useFocusEffect(
    React.useCallback(() => {
      if (!repositories.isReady) {
        // Signed out or switching account: nothing of the last person's stays.
        setData(null);
        return undefined;
      }
      let cancelled = false;
      latestLoad.current(repositories).then(
        (result) => {
          if (!cancelled) setData(result);
        },
        (error: unknown) => logSilentFailure("useStoredData", error),
      );
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the trigger
    }, [repositories, key]),
  );

  return data;
}
