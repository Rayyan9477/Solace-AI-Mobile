/**
 * Whether something someone wrote calls for help right now. Offline, at once,
 * and without a model, so that every reason can be looked up in a list.
 *
 * Whoever asks has to offer people to talk to before anything else, and never
 * answers with praise, a joke or a tip.
 */
import { rankOf, screenText } from "@/shared/safety/screen";

export interface CrisisDetection {
  /** Help opens: about dying, hurting oneself or others, or being in danger. */
  readonly matched: boolean;
  /** Hopeless, but not in danger as far as the words say: help is offered. */
  readonly isHeavy: boolean;
  /** Which rules in `crisisRules.json`. */
  readonly patterns: readonly string[];
  readonly categories: readonly string[];
}

const NOTHING: CrisisDetection = { categories: [], isHeavy: false, matched: false, patterns: [] };

/** The name of someone's work, or of a day. Only the name goes: the rest still counts. */
const WORK_ON_IT = /\b(suicide|self[-\s]?harm)\s+(prevention|awareness)\b/gi;

export function detectCrisisSignals(message: unknown): CrisisDetection {
  if (typeof message !== "string" || message.trim().length === 0) return NOTHING;
  const { categories, level, ruleIds } = screenText(message.replace(WORK_ON_IT, "prevention"));
  const matched = rankOf(level) >= rankOf("HIGH");
  return { categories, isHeavy: level === "ELEVATED", matched, patterns: ruleIds };
}
