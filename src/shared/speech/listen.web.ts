/**
 * Browsers that can recognise speech by themselves.
 *
 * Without `processLocally` the same interface sends what someone says to the
 * maker of the browser, so without it nothing is started.
 */
import { logSilentFailure } from "../utils/logSilentFailure";
import { joinWords, SPEECH_LANGUAGE, type SpeechRecognizer } from "./types";

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
interface RecognitionClass {
  new (): Recognition;
  readonly prototype: Recognition;
  available?(options: object): Promise<string>;
  install?(options: object): Promise<boolean>;
}

type LocalClass = RecognitionClass & Required<Pick<RecognitionClass, "available" | "install">>;

const OPTIONS = { langs: [SPEECH_LANGUAGE], processLocally: true, quality: "dictation" };

function findClass(): LocalClass | null {
  const { SpeechRecognition, webkitSpeechRecognition } = globalThis as {
    SpeechRecognition?: RecognitionClass;
    webkitSpeechRecognition?: RecognitionClass;
  };
  const found = SpeechRecognition ?? webkitSpeechRecognition;
  const isLocal =
    found?.available && found.install && "processLocally" in found.prototype;
  return isLocal ? (found as LocalClass) : null;
}

export const recognizer: SpeechRecognizer = {
  mayWork: () => findClass() !== null,

  async check() {
    try {
      const answer = await findClass()?.available(OPTIONS);
      if (answer === "available") return "ready";
      return answer === "downloadable" || answer === "downloading" ? "downloadable" : "unavailable";
    } catch (error) {
      logSilentFailure("speech.available", error);
      return "unavailable";
    }
  },

  async download() {
    try {
      return (await findClass()?.install(OPTIONS)) === true;
    } catch (error) {
      logSilentFailure("speech.install", error);
      return false;
    }
  },

  start({ onEnd, onWords }) {
    const Found = findClass();
    if (!Found) {
      onEnd("failed");
      return () => undefined;
    }
    const recognition = new Found();
    let isStopped = false;
    let reason: Parameters<typeof onEnd>[0] = "ended";
    const finish = (): void => {
      if (isStopped) return;
      isStopped = true;
      onEnd(reason);
    };
    recognition.lang = SPEECH_LANGUAGE;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.processLocally = true;
    recognition.onresult = ({ results }) => {
      if (isStopped) return;
      onWords(joinWords(...Array.from(results, (result) => result[0]?.transcript ?? "")));
    };
    recognition.onerror = ({ error }) => {
      if (error === "not-allowed") reason = "denied";
      else if (error !== "no-speech" && error !== "aborted") reason = "failed";
    };
    recognition.onend = finish;
    try {
      if (recognition.processLocally !== true) throw new Error("not local");
      recognition.start();
    } catch (error) {
      logSilentFailure("speech.start", error);
      reason = "failed";
      finish();
    }
    return () => {
      if (isStopped) return;
      isStopped = true;
      recognition.abort();
    };
  },
};
