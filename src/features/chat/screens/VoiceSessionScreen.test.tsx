/** Speaking with Solace, from the button in a conversation. */
import React from "react";
import { AppState } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";

import { recognizer } from "@/shared/speech/listen";
import { speak } from "@/shared/speech/speak";
import type { ListeningEvents } from "@/shared/speech/types";
import { QUIET_MS, SILENCE_MS } from "../useVoiceTalk";
import { ActiveChatScreen, type ActiveChatScreenProps } from "./ActiveChatScreen";

jest.mock("@/shared/speech/listen", () => ({
  recognizer: { check: jest.fn(), download: jest.fn(), mayWork: jest.fn(), start: jest.fn() },
}));
jest.mock("@/shared/speech/speak", () => ({ speak: jest.fn() }));

let microphone: ListeningEvents | null = null;
let finishReading: () => void = () => undefined;
const stopReading = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  microphone = null;
  jest.mocked(recognizer.check).mockResolvedValue("ready");
  jest.mocked(recognizer.start).mockImplementation((events) => {
    microphone = events;
    return () => {
      if (microphone === events) microphone = null;
    };
  });
  jest.mocked(speak).mockImplementation((_text, options) => {
    finishReading = () => options?.onDone?.();
    return stopReading;
  });
});
afterEach(() => jest.useRealTimers());

const settle = (ms = 0) => act(async () => jest.advanceTimersByTimeAsync(ms));
const say = (words: string) => act(async () => microphone!.onWords(words));

async function open(props: Partial<ActiveChatScreenProps> = {}) {
  const onSendMessage = jest.fn(async (text: string) => ({ reply: `You said: ${text}` }));
  const element = (more: Partial<ActiveChatScreenProps> = {}) => (
    <ActiveChatScreen
      initialMessages={[]}
      onSendMessage={onSendMessage}
      onCrisisSupport={jest.fn()}
      voice={{ isCovered: false }}
      {...props}
      {...more}
    />
  );
  const view = render(element());
  fireEvent.press(view.getByLabelText("Speak instead of typing"));
  await settle();
  return { ...view, onSendMessage, update: (more: Partial<ActiveChatScreenProps>) => view.rerender(element(more)) };
}
const headline = (view: { getByTestId: (id: string) => { props: { children?: unknown } } }) =>
  view.getByTestId("voice-headline").props.children;

it("is there only where the device can do it by itself", () => {
  const view = render(<ActiveChatScreen initialMessages={[]} />);
  expect(view.queryByLabelText("Speak instead of typing")).toBeNull();
});

it("listens, sends after a pause, reads the answer, and listens again", async () => {
  const view = await open();
  expect(headline(view)).toMatch(/listening/);
  await say("I had a long");
  await settle(SILENCE_MS - 500);
  await say("I had a long day");
  await settle(SILENCE_MS - 500);
  expect(view.onSendMessage).not.toHaveBeenCalled();
  await settle(500);
  expect(view.onSendMessage).toHaveBeenCalledTimes(1);
  expect(view.onSendMessage.mock.calls[0]![0]).toBe("I had a long day");
  // The microphone does not hear the answer.
  expect(microphone).toBeNull();
  await settle(5_000);
  expect(speak).toHaveBeenCalledWith("You said: I had a long day", expect.anything());
  expect(view.getByTestId("voice-reply")).toBeTruthy();
  act(() => finishReading());
  expect(microphone).not.toBeNull();
  // And all of it is in the conversation.
  fireEvent.press(view.getByTestId("keyboard-button"));
  expect(view.getByText("I had a long day")).toBeTruthy();
  expect(microphone).toBeNull();
});

it("switches the microphone off when something is in front, and stays off", async () => {
  const view = await open();
  view.update({ voice: { isCovered: true } });
  expect(microphone).toBeNull();
  view.update({ voice: { isCovered: false } });
  expect(headline(view)).toBe("Paused");
  expect(microphone).toBeNull();
  fireEvent.press(view.getByLabelText("Continue speaking"));
  expect(microphone).not.toBeNull();
});

it("shows help at once when something said sounds like a crisis", async () => {
  const onCrisisDetected = jest.fn();
  const view = await open({ onCrisisDetected });
  await say("I want to end my life");
  await settle(SILENCE_MS);
  expect(onCrisisDetected).toHaveBeenCalledWith("I want to end my life");
  view.update({ voice: { isCovered: true } });
  await settle(5_000);
  expect(speak).not.toHaveBeenCalled();
});

it("keeps what did not go through, and sends it again", async () => {
  const view = await open();
  view.onSendMessage.mockRejectedValueOnce(new Error("offline"));
  await say("Hello");
  await settle(SILENCE_MS + 5_000);
  expect(headline(view)).toMatch(/didn.t go through/);
  fireEvent.press(view.getByLabelText("Send again"));
  await settle(5_000);
  expect(view.onSendMessage.mock.calls.map(([text]) => text)).toEqual(["Hello", "Hello"]);
  expect(headline(view)).toBe("Solace");
});

it("takes what was not sent back to the keyboard", async () => {
  const view = await open();
  await say("half a thought");
  fireEvent.press(view.getByLabelText("Back to typing"));
  expect(view.getByTestId("message-input-field").props.value).toBe("half a thought");
  expect(view.onSendMessage).not.toHaveBeenCalled();
});

it("cuts nothing off: what is too long goes to the field", async () => {
  const view = await open();
  await say("a".repeat(4_001));
  await settle(SILENCE_MS);
  expect(view.getByTestId("message-input-field").props.value).toHaveLength(4_001);
  expect(view.onSendMessage).not.toHaveBeenCalled();
});

it("listens on when the system stops by itself, and pauses when nobody speaks", async () => {
  const view = await open();
  for (let second = 0; second < QUIET_MS / 1000 - 1; second += 5) {
    const events = microphone!;
    await act(async () => events.onEnd("ended"));
    await settle(5_000);
  }
  expect(headline(view)).toBe("Paused");
  expect(microphone).toBeNull();
});

it("says what is wrong when it may not listen", async () => {
  const view = await open();
  await act(async () => microphone!.onEnd("denied"));
  expect(headline(view)).toBe("The microphone is off");
});

it("asks before it downloads, and says when it cannot work", async () => {
  jest.mocked(recognizer.check).mockResolvedValueOnce("downloadable");
  jest.mocked(recognizer.download).mockResolvedValueOnce(true);
  const view = await open();
  expect(recognizer.download).not.toHaveBeenCalled();
  fireEvent.press(view.getByTestId("download-button"));
  await settle();
  expect(microphone).not.toBeNull();
  view.unmount();
  jest.mocked(recognizer.check).mockResolvedValueOnce("unavailable");
  expect(headline(await open())).toMatch(/isn.t possible/);
});

it("sends what was said before a pause, without needing another word", async () => {
  const view = await open();
  await say("I had a long day");
  fireEvent.press(view.getByLabelText("Pause"));
  fireEvent.press(view.getByLabelText("Continue speaking"));
  await settle(SILENCE_MS);
  expect(view.onSendMessage.mock.calls.map(([text]) => text)).toEqual(["I had a long day"]);
});

it("offers help for words that were heard but not sent, once", async () => {
  const onCrisisDetected = jest.fn();
  const view = await open({ onCrisisDetected });
  await say("I want to end my life");
  fireEvent.press(view.getByLabelText("Pause"));
  expect(onCrisisDetected).toHaveBeenCalledWith("I want to end my life");
  fireEvent.press(view.getByLabelText("Continue speaking"));
  await settle(SILENCE_MS + 5_000);
  expect(view.onSendMessage).toHaveBeenCalledTimes(1);
  expect(onCrisisDetected).toHaveBeenCalledTimes(1);
});

it("offers help when someone goes back to typing before it was sent", async () => {
  const onCrisisDetected = jest.fn();
  const view = await open({ onCrisisDetected });
  await say("I want to end my life");
  fireEvent.press(view.getByLabelText("Back to typing"));
  expect(onCrisisDetected).toHaveBeenCalledWith("I want to end my life");
});

it("does not listen when the app was put away while it got ready", async () => {
  const before = AppState.currentState;
  AppState.currentState = "background";
  const view = await open();
  AppState.currentState = before;
  expect(recognizer.start).not.toHaveBeenCalled();
  expect(headline(view)).toBe("Paused");
});

it("keeps an earlier, slow answer from talking over a later turn", async () => {
  const view = await open();
  let answer: (value: { reply: string }) => void = () => undefined;
  view.onSendMessage.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
  view.onSendMessage.mockImplementationOnce(() => new Promise(() => undefined));
  await say("first");
  await settle(SILENCE_MS);
  fireEvent.press(view.getByLabelText("Pause"));
  fireEvent.press(view.getByLabelText("Continue speaking"));
  await say("second");
  await settle(SILENCE_MS);
  await act(async () => answer({ reply: "To the first" }));
  await settle(5_000);
  expect(headline(view)).toBe("Thinking…");
  expect(speak).not.toHaveBeenCalled();
});

it("says while speaking that the answers are scripted", async () => {
  const view = await open({ voice: { isCovered: false, replyNotice: "Demo · scripted replies" } });
  expect(view.getByText(/scripted replies/i)).toBeTruthy();
});
