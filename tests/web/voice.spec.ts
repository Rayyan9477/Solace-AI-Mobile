import { expect, test } from "./app";

/** Stands in for a browser that recognises speech by itself. Its language pack
 *  is not in test browsers, and asking for it ends the page there. */
const withRecognizer = (): void => {
  const running = new Set<object>();
  class Recognition {
    static available = async () => "available";
    static install = async () => true;
    onresult?: (event: object) => void;
    onend?: () => void;
    private isLocal = false;
    get processLocally() {
      return this.isLocal;
    }
    set processLocally(value) {
      this.isLocal = value;
    }
    start() {
      if (!this.isLocal) throw new Error("This would have left the device");
      running.add(this);
    }
    abort() {
      running.delete(this);
    }
  }
  Object.assign(window, {
    SpeechRecognition: Recognition,
    isMicrophoneOn: () => running.size > 0,
    say: (words: string) =>
      running.forEach((one) => (one as Recognition).onresult?.({ results: [[{ transcript: words }]] })),
  });
};
type Fake = Window & { isMicrophoneOn: () => boolean; say: (words: string) => void };
const say = (words: string) => (window as unknown as Fake).say(words);
const isOn = () => (window as unknown as Fake).isMicrophoneOn();

test("someone can speak with Solace, and the microphone is off whenever it should be", async ({
  app,
  page,
}) => {
  await page.addInitScript(withRecognizer);
  await app.openSignedIn("/chat");
  await app.$("new-conversation-fab").click();
  await page.getByLabel("Speak instead of typing").click();
  await expect(app.$("voice-headline")).toHaveText(/listening/);
  expect(await page.evaluate(isOn)).toBe(true);
  await page.evaluate(say, "It was a long day");
  await expect(app.$("voice-words")).toHaveText("It was a long day");
  await expect(app.$("voice-headline")).toHaveText("Thinking…", { timeout: 6_000 });
  expect(await page.evaluate(isOn)).toBe(false);
  await expect(app.$("voice-reply")).toBeVisible();
  // Then it is someone's turn again.
  await expect.poll(() => page.evaluate(isOn)).toBe(true);

  await page.evaluate(say, "I want to end my life");
  await expect(app.$("crisis-support-screen")).toBeVisible({ timeout: 6_000 });
  expect(await page.evaluate(isOn)).toBe(false);
  await app.$("close-button").click();
  await expect(app.$("voice-headline")).toHaveText("Paused");
  expect(await page.evaluate(isOn)).toBe(false);

  await page.getByLabel("Continue speaking").click();
  expect(await page.evaluate(isOn)).toBe(true);
  await page.evaluate(say, "and then");
  await page.getByLabel("Back to typing").click();
  expect(await page.evaluate(isOn)).toBe(false);
  await expect(app.$("message-input-field")).toHaveValue("and then");
  await expect(page.getByText("It was a long day", { exact: true })).toBeVisible();
});

test("speaking is not offered by a browser that would send the voice away", async ({
  app,
  page,
}) => {
  await page.addInitScript(() => {
    class Online {}
    Object.assign(window, { SpeechRecognition: Online, webkitSpeechRecognition: Online });
  });
  await app.openSignedIn("/chat");
  await app.$("new-conversation-fab").click();
  await expect(app.$("message-input-field")).toBeVisible();
  await expect(page.getByLabel("Speak instead of typing")).toHaveCount(0);
});
