/**
 * Talking with Solace instead of typing: listens, sends, reads the answer
 * aloud, and listens again.
 *
 * The microphone is on in one phase only, and leaving that phase in any way
 * switches it off.
 */
import React from "react";
import { AppState } from "react-native";

import { recognizer } from "@/shared/speech/listen";
import { speak } from "@/shared/speech/speak";
import { joinWords } from "@/shared/speech/types";

export type VoicePhase =
  | "checking"
  | "needsDownload"
  | "downloading"
  | "unsupported"
  | "listening"
  | "thinking"
  | "speaking"
  | "paused"
  /** The microphone may not be used. */
  | "denied"
  /** Listening did not work. */
  | "notHeard"
  /** It is in the conversation, but did not go through. */
  | "notSent";

/** Long enough to look for a word, which can take a while when things are hard. */
export const SILENCE_MS = 3_000;
/** Then someone has most likely gone, or changed their mind. */
export const QUIET_MS = 45_000;
/** Some systems stop after a few seconds without a word. */
const RESTART_MS = 250;

export interface VoiceTalk {
  readonly phase: VoicePhase;
  /** Said, and not sent yet. */
  readonly words: string;
  /** The last answer. */
  readonly reply: string;
  readonly pause: () => void;
  /** Listens again, or sends again what did not go through. */
  readonly resume: () => void;
  readonly download: () => void;
}

const IN_PROGRESS: readonly VoicePhase[] = ["listening", "thinking", "speaking"];

/**
 * @param send - resolves to the answer, or null when it did not go through
 * @param isCovered - something is in front of it, such as crisis support
 */
export function useVoiceTalk({
  send,
  sendAgain,
  isCovered,
}: {
  send: (text: string) => Promise<string | null>;
  /** The last message that failed. */
  sendAgain: () => Promise<string | null>;
  isCovered: boolean;
}): VoiceTalk {
  const [phase, setPhase] = React.useState<VoicePhase>("checking");
  const [words, setWords] = React.useState("");
  const [reply, setReply] = React.useState("");
  /** Goes up to listen again after the system stopped by itself. */
  const [round, setRound] = React.useState(0);
  const latest = React.useRef({ send, sendAgain, words });
  latest.current = { send, sendAgain, words };
  /** When to stop waiting for someone to speak. */
  const quietAt = React.useRef<number | null>(null);
  const isMounted = React.useRef(true);
  React.useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  React.useEffect(() => {
    if (phase !== "checking") return undefined;
    let isOver = false;
    void recognizer.check().then((support) => {
      if (isOver) return;
      setPhase(
        support === "ready"
          ? "listening"
          : support === "downloadable"
            ? "needsDownload"
            : "unsupported",
      );
    });
    return () => {
      isOver = true;
    };
  }, [phase]);

  React.useEffect(() => {
    // Not for a moment, not even before it is paused below.
    if (phase !== "listening" || isCovered) {
      quietAt.current = null;
      return undefined;
    }
    // What was said before a pause, or before the system stopped.
    const before = latest.current.words;
    let silence: ReturnType<typeof setTimeout> | undefined;
    let restart: ReturnType<typeof setTimeout> | undefined;
    quietAt.current ??= Date.now() + QUIET_MS;
    const quiet = setTimeout(() => setPhase("paused"), quietAt.current - Date.now());
    const stop = recognizer.start({
      onEnd: (reason) => {
        if (reason === "ended") {
          if (latest.current.words.trim()) setPhase("thinking");
          else restart = setTimeout(() => setRound((count) => count + 1), RESTART_MS);
        } else setPhase(reason === "denied" ? "denied" : "notHeard");
      },
      onWords: (heard) => {
        clearTimeout(quiet);
        clearTimeout(silence);
        const all = joinWords(before, heard);
        latest.current.words = all;
        setWords(all);
        if (all) silence = setTimeout(() => setPhase("thinking"), SILENCE_MS);
      },
    });
    return () => {
      clearTimeout(quiet);
      clearTimeout(silence);
      clearTimeout(restart);
      stop();
    };
  }, [isCovered, phase, round]);

  React.useEffect(() => {
    if (phase !== "thinking") return;
    const said = latest.current.words;
    setWords("");
    setReply("");
    const { send: sendNew, sendAgain: sendOld } = latest.current;
    // Nothing new was said: this is another try.
    void (said ? sendNew(said) : sendOld()).then((answer) => {
      if (!isMounted.current) return;
      if (answer) setReply(answer);
      // Paused meanwhile: then the answer is there to read, and that is all.
      setPhase((now) => (now === "thinking" ? (answer ? "speaking" : "notSent") : now));
    });
  }, [phase]);

  React.useEffect(() => {
    if (phase !== "speaking") return undefined;
    return speak(reply, { onDone: () => setPhase("listening") });
  }, [phase, reply]);

  const pause = React.useCallback((): void => {
    setPhase((now) => (IN_PROGRESS.includes(now) ? "paused" : now));
  }, []);
  React.useEffect(() => {
    if (isCovered) pause();
  }, [isCovered, pause, phase]);
  React.useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") pause();
    });
    return () => subscription.remove();
  }, [pause]);

  return {
    download: () => {
      setPhase("downloading");
      void recognizer.download().then((isThere) => {
        if (isMounted.current) setPhase(isThere ? "listening" : "needsDownload");
      });
    },
    pause,
    phase,
    reply,
    resume: () => setPhase((now) => (now === "notSent" ? "thinking" : "listening")),
    words,
  };
}
