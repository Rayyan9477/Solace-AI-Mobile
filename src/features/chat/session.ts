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
 * When help was last offered in a conversation, for as long as the app is open
 * and nowhere else. The service's word, and words never sent, are in no history.
 */
const crisisSeen = new Map<string, number>();
export const noteCrisis = (conversationId = ""): void => {
  crisisSeen.set(conversationId, Date.now());
};
export const crisisSeenAt = (conversationId = ""): number | undefined =>
  crisisSeen.get(conversationId);

/**
 * @param messages - oldest first
 * @param seenAt - see `crisisSeenAt`
 * @returns null when nothing was said yet
 */
export function describeSession(
  messages: readonly { readonly role: "user" | "ai"; readonly text: string; readonly timestamp: number }[],
  seenAt?: number,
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
      // Words too long to send come before the shorter ones that start the talk.
      (seenAt !== undefined && seenAt >= session[0]!.timestamp - PAUSE_MS) ||
      session.some(({ role, text }) => role === "user" && detectCrisisSignals(text).matched),
    startedAt: session[0]!.timestamp,
  };
}
