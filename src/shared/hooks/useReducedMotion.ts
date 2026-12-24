/**
 * useReducedMotion Hook
 * Respects the user's OS-level "Reduce Motion" accessibility setting.
 * Returns true when reduced motion is enabled.
 */
import { useState, useEffect } from "react";
import { AccessibilityInfo, Platform } from "react-native";

/** Browsers can say at once, so nothing starts moving before we know. */
const knownAtOnce = (): boolean =>
  Platform.OS === "web" &&
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

export function useReducedMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(knownAtOnce);

  useEffect(() => {
    // Check initial value
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);

    // Listen for changes
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion
    );

    return () => {
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}
