/** Reads aloud, with voices that are on the device. */
import * as Speech from "expo-speech";

import { logSilentFailure } from "../utils/logSilentFailure";

/** Some browsers have no voices and never say so. */
const VOICES_TIMEOUT_MS = 1_000;

type Voice = Speech.Voice & { readonly localService?: boolean; readonly isDefault?: boolean };

/** Browsers mark voices that need their maker's server, Android names them so. */
const isOnDevice = ({ identifier, localService }: Voice): boolean =>
  localService !== false && !/network/i.test(identifier);

async function findVoice(): Promise<Voice | undefined> {
  const voices = (await Promise.race([
    Speech.getAvailableVoicesAsync(),
    new Promise<[]>((resolve) => setTimeout(() => resolve([]), VOICES_TIMEOUT_MS)),
  ])) as Voice[];
  const english = voices.filter(
    (voice) => /^en\b/i.test(voice.language.replace("_", "-")) && isOnDevice(voice),
  );
  return (
    english.find(({ isDefault }) => isDefault) ??
    english.find(({ language }) => /^en[-_]us/i.test(language)) ??
    english[0]
  );
}

/**
 * @param onDone - called once when it has been read, or could not be. Not
 *   after it was stopped.
 * @returns stops it
 */
export function speak(
  text: string,
  { onDone = () => undefined, rate = 0.95 }: { onDone?: () => void; rate?: number } = {},
): () => void {
  let isOver = false;
  const finish = (): void => {
    if (isOver) return;
    isOver = true;
    onDone();
  };
  findVoice().then(
    (voice) => {
      if (isOver) return;
      // Without one the words are on the page, and stay there.
      if (!voice) return finish();
      Speech.speak(text, {
        language: voice.language,
        onDone: finish,
        onError: finish,
        rate,
        voice: voice.identifier,
      });
    },
    (error: unknown) => {
      logSilentFailure("speech.voices", error);
      finish();
    },
  );
  return () => {
    if (isOver) return;
    isOver = true;
    void Speech.stop();
  };
}
