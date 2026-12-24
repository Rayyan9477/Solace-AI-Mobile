/** Says something to a screen reader, without moving anyone anywhere. */
import { AccessibilityInfo } from "react-native";

export const announce = (words: string): void =>
  AccessibilityInfo.announceForAccessibility(words);
