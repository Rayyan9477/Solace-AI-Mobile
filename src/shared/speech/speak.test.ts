/** Only voices that are on the device may read what someone is told. */
import * as Speech from "expo-speech";

import { speak } from "./speak";

const voices = (list: object[]) =>
  jest.mocked(Speech.getAvailableVoicesAsync).mockResolvedValue(list as Speech.Voice[]);
const settle = () => new Promise((resolve) => setImmediate(resolve));
const spoken = () => jest.mocked(Speech.speak).mock.calls;

beforeEach(() => jest.clearAllMocks());

it("leaves out voices that need a server", async () => {
  voices([
    { identifier: "Google US English", language: "en-US", localService: false },
    { identifier: "en-us-x-iob-network", language: "en-US" },
    { identifier: "Anna", language: "de-DE", localService: true },
    { identifier: "Samantha", language: "en_US", localService: true },
  ]);
  speak("Hello");
  await settle();
  expect(spoken()).toEqual([["Hello", expect.objectContaining({ voice: "Samantha" })]]);
});

it("says nothing, and carries on, when there is no such voice", async () => {
  voices([{ identifier: "Google US English", language: "en-US", localService: false }]);
  const onDone = jest.fn();
  speak("Hello", { onDone });
  await settle();
  expect(spoken()).toEqual([]);
  expect(onDone).toHaveBeenCalledTimes(1);
});

it("does not start, or carry on, once it was stopped", async () => {
  voices([{ identifier: "Samantha", language: "en-US", localService: true }]);
  const onDone = jest.fn();
  speak("Hello", { onDone })();
  await settle();
  expect(spoken()).toEqual([]);
  const stop = speak("Hello", { onDone });
  await settle();
  stop();
  expect(Speech.stop).toHaveBeenCalled();
  spoken()[0]![1]!.onDone!();
  expect(onDone).not.toHaveBeenCalled();
});
