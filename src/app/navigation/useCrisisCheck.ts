/** Opens crisis support when something someone wrote sounds like a crisis. */
import React from "react";
import type { NavigationProp } from "@react-navigation/native";

import { detectCrisisSignals } from "../../features/chat/services/crisisClassifier";
import type { RootStackParamList } from "../../shared/types/navigation";

interface Navigator {
  getParent: () => unknown;
}

export interface CrisisCheck {
  readonly openSupport: () => void;
  /**
   * The same words open it only once while the page is open.
   * @returns whether it opened just now
   */
  readonly check: (...texts: readonly string[]) => boolean;
}

/**
 * For every field people write freely in. It never gets in the way of saving:
 * support opens on top, and what was written is still there underneath.
 */
export function useCrisisCheck(navigation: Navigator): CrisisCheck {
  const latest = React.useRef(navigation);
  latest.current = navigation;
  const seen = React.useRef(new Set<string>());

  const openSupport = React.useCallback((): void => {
    // Actions go up until a navigator knows the name.
    (latest.current.getParent() as NavigationProp<RootStackParamList> | undefined)?.navigate(
      "CrisisModal",
      { screen: "CrisisSupport" },
    );
  }, []);
  const check = React.useCallback(
    (...texts: readonly string[]): boolean => {
      const alarming = texts.filter(
        (text) => !seen.current.has(text) && detectCrisisSignals(text).matched,
      );
      alarming.forEach((text) => seen.current.add(text));
      if (alarming.length > 0) openSupport();
      return alarming.length > 0;
    },
    [openSupport],
  );
  return { check, openSupport };
}
