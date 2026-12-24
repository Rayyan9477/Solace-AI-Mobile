/** A browser either understands speech by itself, or nothing is started. */
import { recognizer } from "./listen.web";

const scope = globalThis as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
let started: FakeRecognition[] = [];

class FakeRecognition {
  static available = jest.fn(async () => "available");
  static install = jest.fn(async () => true);
  lang = "";
  continuous = false;
  interimResults = false;
  onresult?: (event: object) => void;
  onerror?: (event: { error: string }) => void;
  onend?: () => void;
  abort = jest.fn();
  private isLocal = false;
  get processLocally(): boolean {
    return this.isLocal;
  }
  set processLocally(value: boolean) {
    this.isLocal = value;
  }
  start(): void {
    started.push(this);
  }
}

beforeEach(() => {
  started = [];
  scope.SpeechRecognition = FakeRecognition;
});
afterEach(() => {
  delete scope.SpeechRecognition;
  delete scope.webkitSpeechRecognition;
});

const events = () => ({ onEnd: jest.fn(), onWords: jest.fn() });

it("is not offered by a browser that would send the voice to its maker", () => {
  delete scope.SpeechRecognition;
  expect(recognizer.mayWork()).toBe(false);
  scope.webkitSpeechRecognition = class {
    start = () => started.push(this as never);
  };
  expect(recognizer.mayWork()).toBe(false);
  const { onEnd, onWords } = events();
  recognizer.start({ onEnd, onWords });
  expect(started).toEqual([]);
  expect(onEnd).toHaveBeenCalledWith("failed");
});

it("asks only about recognising on the device, and starts only that", async () => {
  expect(await recognizer.check()).toBe("ready");
  expect(FakeRecognition.available).toHaveBeenCalledWith(
    expect.objectContaining({ langs: ["en-US"], processLocally: true }),
  );
  recognizer.start(events());
  expect(started[0]).toMatchObject({ lang: "en-US", processLocally: true });
});

it.each([
  ["downloadable", "downloadable"],
  ["downloading", "downloadable"],
  ["unavailable", "unavailable"],
])("%s means %s", async (answer, support) => {
  FakeRecognition.available.mockResolvedValueOnce(answer);
  expect(await recognizer.check()).toBe(support);
});

it("treats a check that fails as not possible", async () => {
  FakeRecognition.available.mockRejectedValueOnce(new Error("no"));
  expect(await recognizer.check()).toBe("unavailable");
});

it("passes on everything heard, and says why it ended", () => {
  const { onEnd, onWords } = events();
  recognizer.start({ onEnd, onWords });
  started[0]!.onresult!({ results: [[{ transcript: "I had " }], [{ transcript: " a long day" }]] });
  expect(onWords).toHaveBeenCalledWith("I had a long day");
  started[0]!.onerror!({ error: "not-allowed" });
  started[0]!.onend!();
  expect(onEnd.mock.calls).toEqual([["denied"]]);
});

it("takes silence for an end, and a missing language for a failure", () => {
  const quiet = events();
  recognizer.start(quiet);
  started[0]!.onerror!({ error: "no-speech" });
  started[0]!.onend!();
  expect(quiet.onEnd).toHaveBeenCalledWith("ended");
  const missing = events();
  recognizer.start(missing);
  started[1]!.onerror!({ error: "service-not-allowed" });
  started[1]!.onend!();
  expect(missing.onEnd).toHaveBeenCalledWith("failed");
});

it("is silent once stopped", () => {
  const { onEnd, onWords } = events();
  recognizer.start({ onEnd, onWords })();
  expect(started[0]!.abort).toHaveBeenCalled();
  started[0]!.onresult!({ results: [[{ transcript: "late" }]] });
  started[0]!.onend!();
  expect(onWords).not.toHaveBeenCalled();
  expect(onEnd).not.toHaveBeenCalled();
});
