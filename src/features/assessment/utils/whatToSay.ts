/**
 * What is said after the five questions: their own answers taken up, and what
 * may help next. Nothing is added up, and nobody gets a score or a grade.
 */
import { findPractice } from "../../../shared/content/catalog";

/** The chosen option of each question. Left out, or empty, where it was skipped. */
export interface Said {
  concern?: string;
  mood?: string;
  state?: string;
  overwhelmed?: string;
  exercise?: string;
}

export type NextStep = { iconName: string; label: string; detail: string } & (
  | { kind: "practice"; practiceId: string }
  | { kind: "check-in" }
  | { kind: "journal" }
  | { kind: "someone" }
);

/** Errs on the side of offering a person: a false alarm costs one press. */
export const soundsLow = ({ concern, mood, state, overwhelmed }: Said): boolean =>
  mood === "low" ||
  mood === "stressed" ||
  state === "low" ||
  overwhelmed === "daily" ||
  (overwhelmed === "often" && mood !== "good") ||
  // Came because of low mood, and did not say that things are fine.
  (concern === "low-mood" && !(mood === "good" && state === "steady"));

/** In their words, the heaviest first. */
function phrases(said: Said): string[] {
  const { concern, mood, state, overwhelmed } = said;
  const hard = [
    mood === "low" ? "you've been feeling low" : state === "low" && "you feel mostly low",
    overwhelmed === "daily" && "you've felt overwhelmed nearly every day",
    overwhelmed === "often" && "you've often felt overwhelmed",
    mood === "stressed" && "you've been feeling stressed",
    concern === "low-mood" && mood !== "low" && state !== "low" && "low mood is on your mind",
    concern === "anxiety" && "anxiety is on your mind",
    concern === "sleep" && "sleep has been difficult",
    concern === "focus" && "you're looking for focus and clarity",
  ];
  const rest = [
    mood === "good" && "things have been mostly good",
    mood === "neutral" && "things have felt neutral",
    state === "mixed" && "your days are mixed",
    state === "steady" && "you feel mostly steady",
    overwhelmed === "sometimes" && "you've sometimes felt overwhelmed",
    overwhelmed === "rare" && "you've rarely felt overwhelmed",
  ];
  // Good news is no answer to someone who is having a hard time.
  return [...hard, ...(soundsLow(said) ? [] : rest)].filter((one): one is string => Boolean(one));
}

function summaryOf(said: Said): string {
  if (!Object.values(said).some(Boolean)) return "You skipped the questions, and that's fine.";
  const [first, second] = phrases(said);
  if (!first) return "Thank you for telling us.";
  return `You said ${first}${second ? `, and ${second}` : ""}.`;
}

function practiceFor({ concern, mood, state, overwhelmed }: Said): string {
  if (concern === "sleep") return "wind-down";
  if (overwhelmed === "daily" || overwhelmed === "often" || mood === "stressed") return "quick-reset";
  if (concern === "anxiety") return "breath-478";
  if (mood === "low" || state === "low" || concern === "low-mood") return "loving-kindness";
  if (concern === "focus") return "noting";
  return "body-scan";
}

function stepsFor(said: Said): NextStep[] {
  const practice = findPractice(practiceFor(said))!;
  const last: NextStep = soundsLow(said)
    ? {
        detail: "A friend, someone in your family, or your doctor.",
        iconName: "user",
        kind: "someone",
        label: "Tell someone you trust how it has been",
      }
    : {
        detail: "A few lines, to read on a harder day.",
        iconName: "book-open",
        kind: "journal",
        label: "Write down what helps you",
      };
  return [
    {
      detail: `${practice.durationMinutes} minutes, whenever you like.`,
      iconName: practice.iconName,
      kind: "practice",
      label: `Try "${practice.title}"`,
      practiceId: practice.id,
    },
    {
      detail: "A few seconds a day shows what helps.",
      iconName: "heart",
      kind: "check-in",
      label: "Check in with your mood",
    },
    last,
  ];
}

export function whatToSay(said: Said): {
  summary: string;
  needsSomeone: boolean;
  steps: NextStep[];
} {
  return { needsSomeone: soundsLow(said), steps: stepsFor(said), summary: summaryOf(said) };
}
