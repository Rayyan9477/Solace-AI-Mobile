/** Turning speech into words, on this device or not at all. */

export type SpeechSupport =
  | "ready"
  /** After something is downloaded once. */
  | "downloadable"
  | "unavailable";

export type ListeningEnd =
  /** Nobody spoke, or the system stopped by itself. */
  | "ended"
  /** The microphone may not be used. */
  | "denied"
  | "failed";

export interface ListeningEvents {
  /** Everything heard since `start`, which can still change while speaking. */
  readonly onWords: (words: string) => void;
  /** Not called after the returned function was. */
  readonly onEnd: (reason: ListeningEnd) => void;
}

export interface SpeechRecognizer {
  /** Whether it is worth offering. Asks nothing of the system. */
  mayWork(): boolean;
  check(): Promise<SpeechSupport>;
  /** Only in answer to a press: browsers refuse it otherwise. */
  download(): Promise<boolean>;
  /** @returns switches the microphone off at once */
  start(events: ListeningEvents): () => void;
}

/** The app is in English, and so is what it understands. */
export const SPEECH_LANGUAGE = "en-US";

export const joinWords = (...parts: readonly string[]): string =>
  parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
