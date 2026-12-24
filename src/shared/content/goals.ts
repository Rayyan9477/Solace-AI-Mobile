/** What someone said they are here for, and what that changes on Home. */
import type { HomeArticle } from "@/features/dashboard/screens/HomeDashboardScreen";
import type { GoalId } from "@/features/onboarding/screens/GoalsPickerScreen";
import { findPractice } from "./catalog";

/** Where the chosen goals are kept, as a JSON list. */
export const GOALS_KEY = "profile.goals";

/** Practices that go with each goal, best first. */
const PRACTICES: Readonly<Record<GoalId, readonly string[]>> = {
  anxiety: ["breath-478", "body-scan"],
  focus: ["noting", "quick-reset"],
  growth: ["loving-kindness", "monday-reset"],
  journal: ["monday-reset", "noting"],
  mindful: ["noting", "loving-kindness"],
  mood: ["loving-kindness", "monday-reset"],
  sleep: ["wind-down", "breath-478"],
  stress: ["quick-reset", "body-scan"],
};
const ANYONE: readonly string[] = ["breath-478", "body-scan", "loving-kindness"];
const SHOWN = 3;

const isGoal = (value: unknown): value is GoalId =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(PRACTICES, value);

export function parseGoals(stored: string | null | undefined): GoalId[] {
  try {
    const parsed: unknown = JSON.parse(stored ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isGoal) : [];
  } catch {
    return [];
  }
}

/** Three practices for Home: the best of each goal first, then the next best. */
export function practicesFor(goals: readonly GoalId[]): HomeArticle[] {
  const ranked = [
    ...[0, 1].flatMap((rank) => goals.map((goal) => PRACTICES[goal][rank]!)),
    ...ANYONE,
  ];
  return [...new Set(ranked)].slice(0, SHOWN).flatMap((id) => {
    const practice = findPractice(id);
    if (!practice) return [];
    return [
      {
        category: practice.category === "BREATHING" ? "Breathing" : "Meditation",
        iconName: practice.iconName,
        id,
        readMinutes: practice.durationMinutes ?? 0,
        thumbnailGradient: practice.hue as HomeArticle["thumbnailGradient"],
        title: practice.title,
      },
    ];
  });
}
