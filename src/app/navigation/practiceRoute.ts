/** Which screen a practice opens, from wherever it was tapped. */
import type { NavigatorScreenParams } from "@react-navigation/native";

import { findPractice } from "../../shared/content/catalog";
import type { MindfulStackParamList } from "../../shared/types/navigation";

export function practiceRoute(
  id: string,
): NavigatorScreenParams<MindfulStackParamList> {
  const practice = findPractice(id);
  if (!practice) return { screen: "MindfulnessLibrary" };
  if (practice.kind === "soundscape") {
    return { screen: "Soundscapes", params: { soundId: id } };
  }
  if (practice.category === "BREATHING") {
    return { screen: "BreathingExerciseActive", params: { patternId: id } };
  }
  return { screen: "MindfulPlayer", params: { sessionId: id } };
}
