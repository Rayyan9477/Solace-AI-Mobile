/**
 * Phones that can recognise speech by themselves.
 *
 * `requiresOnDeviceRecognition` alone is no promise. In version 3.1.3 of the
 * package, iOS drops it when the language is not on the phone and asks Apple,
 * and Android 12 uses the online service. So this checks first, every time.
 */
import { Platform } from "react-native";
import { ExpoSpeechRecognitionModule as Module } from "expo-speech-recognition";

import { logSilentFailure } from "../utils/logSilentFailure";
import { joinWords, SPEECH_LANGUAGE, type SpeechRecognizer } from "./types";

/** The first version whose recogniser is bound to the device. */
const FIRST_LOCAL_ANDROID = 33;

/**
 * iOS only says whether the phone's own language is there. Asking for another
 * one could go to Apple without a word.
 */
function language(): string | null {
  if (Platform.OS === "android") return SPEECH_LANGUAGE;
  const own = Intl.DateTimeFormat().resolvedOptions().locale;
  return own.toLowerCase().startsWith("en") ? own : null;
}

function isLocal(): boolean {
  try {
    if (Platform.OS === "android" && Number(Platform.Version) < FIRST_LOCAL_ANDROID) return false;
    return language() !== null && Module.supportsOnDeviceRecognition();
  } catch (error) {
    logSilentFailure("speech.supports", error);
    return false;
  }
}

export const recognizer: SpeechRecognizer = {
  mayWork: isLocal,

  async check() {
    if (!isLocal()) return "unavailable";
    if (Platform.OS !== "android") return "ready";
    try {
      const { installedLocales, locales } = await Module.getSupportedLocales({});
      if (installedLocales.includes(SPEECH_LANGUAGE)) return "ready";
      return locales.includes(SPEECH_LANGUAGE) ? "downloadable" : "unavailable";
    } catch (error) {
      logSilentFailure("speech.locales", error);
      return "unavailable";
    }
  },

  async download() {
    try {
      const { status } = await Module.androidTriggerOfflineModelDownload({
        locale: SPEECH_LANGUAGE,
      });
      return status === "download_success";
    } catch (error) {
      logSilentFailure("speech.download", error);
      return false;
    }
  },

  start({ onEnd, onWords }) {
    let isStopped = false;
    let reason: Parameters<typeof onEnd>[0] = "ended";
    let finished = "";
    const listeners: { remove: () => void }[] = [];
    const close = (): void => {
      isStopped = true;
      listeners.forEach((listener) => listener.remove());
    };
    const finish = (): void => {
      if (isStopped) return;
      close();
      onEnd(reason);
    };
    const begin = async (): Promise<void> => {
      const { granted } = await Module.requestMicrophonePermissionsAsync();
      if (isStopped) return;
      const lang = language();
      if (!granted || !lang || !isLocal()) {
        reason = granted ? "failed" : "denied";
        finish();
        return;
      }
      listeners.push(
        Module.addListener("result", ({ isFinal, results }) => {
          const heard = results[0]?.transcript ?? "";
          onWords(joinWords(finished, heard));
          if (isFinal) finished = joinWords(finished, heard);
        }),
        Module.addListener("error", ({ error }) => {
          if (error === "not-allowed") reason = "denied";
          else if (error !== "no-speech" && error !== "aborted" && error !== "speech-timeout") {
            reason = "failed";
          }
        }),
        Module.addListener("end", finish),
      );
      Module.start({
        addsPunctuation: true,
        continuous: true,
        interimResults: true,
        iosTaskHint: "dictation",
        lang,
        requiresOnDeviceRecognition: true,
      });
    };
    begin().catch((error: unknown) => {
      logSilentFailure("speech.start", error);
      reason = "failed";
      finish();
    });
    return () => {
      if (isStopped) return;
      close();
      Module.abort();
    };
  },
};
