/** A phone either understands speech by itself, or nothing is started. */
import { Platform } from "react-native";
import { ExpoSpeechRecognitionModule } from "expo-speech-recognition";

import { recognizer } from "./listen";

type Listener = (event: object) => void;
const mockListeners: Record<string, Listener> = {};
jest.mock("expo-speech-recognition", () => ({
  ExpoSpeechRecognitionModule: {
    abort: jest.fn(),
    addListener: jest.fn((name: string, listener: Listener) => {
      mockListeners[name] = listener;
      return { remove: () => delete mockListeners[name] };
    }),
    androidTriggerOfflineModelDownload: jest.fn(async () => ({ status: "download_success" })),
    getSupportedLocales: jest.fn(async () => ({ installedLocales: ["en-US"], locales: ["en-US"] })),
    requestMicrophonePermissionsAsync: jest.fn(async () => ({ granted: true })),
    start: jest.fn(),
    supportsOnDeviceRecognition: jest.fn(() => true),
  },
}));
const native = ExpoSpeechRecognitionModule as jest.Mocked<typeof ExpoSpeechRecognitionModule>;

const phone = (os: "android" | "ios", version: number | string, locale = "en-GB"): void => {
  jest.replaceProperty(Platform, "OS", os);
  jest.spyOn(Platform, "Version", "get").mockReturnValue(version as never);
  jest
    .spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
    .mockReturnValue({ locale } as Intl.ResolvedDateTimeFormatOptions);
};
const settle = () => new Promise((resolve) => setImmediate(resolve));
const events = () => ({ onEnd: jest.fn(), onWords: jest.fn() });

afterEach(() => {
  jest.restoreAllMocks();
  native.start.mockClear();
  native.abort.mockClear();
  Object.keys(mockListeners).forEach((name) => delete mockListeners[name]);
});

it("is not offered where the phone would ask someone else", () => {
  phone("ios", "18.0");
  expect(recognizer.mayWork()).toBe(true);
  // Apple only says whether the phone's own language is there.
  phone("ios", "18.0", "de-DE");
  expect(recognizer.mayWork()).toBe(false);
  // Android 12 ignores the wish to stay on the device.
  phone("android", 32);
  expect(recognizer.mayWork()).toBe(false);
  phone("android", 33);
  expect(recognizer.mayWork()).toBe(true);
  native.supportsOnDeviceRecognition.mockReturnValueOnce(false);
  expect(recognizer.mayWork()).toBe(false);
});

it("asks Android whether the language is there already", async () => {
  phone("android", 34);
  expect(await recognizer.check()).toBe("ready");
  native.getSupportedLocales.mockResolvedValueOnce({ installedLocales: [], locales: ["en-US"] });
  expect(await recognizer.check()).toBe("downloadable");
  expect(await recognizer.download()).toBe(true);
  native.getSupportedLocales.mockResolvedValueOnce({ installedLocales: [], locales: ["de-DE"] });
  expect(await recognizer.check()).toBe("unavailable");
});

it("starts on the device, in the language that is there", async () => {
  phone("ios", "18.0", "en-GB");
  const { onEnd, onWords } = events();
  recognizer.start({ onEnd, onWords });
  await settle();
  expect(native.start).toHaveBeenCalledWith(
    expect.objectContaining({ lang: "en-GB", requiresOnDeviceRecognition: true }),
  );
  mockListeners.result!({ isFinal: true, results: [{ transcript: "I had" }] });
  mockListeners.result!({ isFinal: false, results: [{ transcript: "a long day" }] });
  expect(onWords).toHaveBeenLastCalledWith("I had a long day");
  mockListeners.end!({});
  expect(onEnd).toHaveBeenCalledWith("ended");
  expect(mockListeners).toEqual({});
});

it("starts nothing without permission, or when it was left meanwhile", async () => {
  phone("ios", "18.0");
  native.requestMicrophonePermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
  const refused = events();
  recognizer.start(refused);
  await settle();
  expect(refused.onEnd).toHaveBeenCalledWith("denied");
  const left = events();
  recognizer.start(left)();
  await settle();
  expect(left.onEnd).not.toHaveBeenCalled();
  expect(native.start).not.toHaveBeenCalled();
});
