/** What can be said for certain about the part of a conversation just had. */
import { detectCrisisSignals } from "./services/crisisClassifier";

export interface SessionFacts {
  readonly startedAt: number;
  readonly endedAt: number;
  /** Something in it sounded like a crisis. */
  readonly hadCrisis: boolean;
}

/** After a pause this long it is another talk, even in the same conversation. */
const PAUSE_MS = 30 * 60 * 1000;

/**
 * @param messages - oldest first
 * @param sawCrisis - the service noticed one, which the words may not show
 * @returns null when nothing was said yet
 */
export function describeSession(
  messages: readonly { readonly role: "user" | "ai"; readonly text: string; readonly timestamp: number }[],
  sawCrisis = false,
): SessionFacts | null {
  const last = messages[messages.length - 1];
  if (!last || !messages.some(({ role }) => role === "user")) return null;
  let first = messages.length - 1;
  while (first > 0 && messages[first]!.timestamp - messages[first - 1]!.timestamp <= PAUSE_MS) {
    first -= 1;
  }
  const session = messages.slice(first);
  return {
    endedAt: last.timestamp,
    hadCrisis:
      sawCrisis ||
      session.some(({ role, text }) => role === "user" && detectCrisisSignals(text).matched),
    startedAt: session[0]!.timestamp,
  };
}
