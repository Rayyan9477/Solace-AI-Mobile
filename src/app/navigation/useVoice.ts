/** Speaking instead of typing, for the conversation pages. */
import React from "react";
import { useIsFocused } from "@react-navigation/native";

import { useIsCovered } from "../../shared/lock/covered";
import { recognizer } from "../../shared/speech/listen";

export function useVoice(): { isCovered: boolean } | undefined {
  const isLocked = useIsCovered();
  const isInFront = useIsFocused();
  const [mayWork] = React.useState(recognizer.mayWork);
  return mayWork ? { isCovered: isLocked || !isInFront } : undefined;
}
