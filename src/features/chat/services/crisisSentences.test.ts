/** Sentences found in reviews of the app. The backend's own are in `screen.test.ts`. */
import { detectCrisisSignals } from "./crisisClassifier";

const levelOf = (text: string): string => {
  const { isHeavy, matched } = detectCrisisSignals(text);
  if (matched) return "opens help";
  return isHeavy ? "offers a person" : "nothing";
};

it.each([
  "I wish I wouldn't wake up", "I wish I didn't wake up", "I wish that I never woke up",
  "I drank bleach", "I want to drink a bottle of bleach", "I took rat poison",
  "I feel like ending it", "ending it would be easier", "I want out of this life", "I'd be better dead",
  "I'm not safe", "I'm not safe here", "I am scared of what I might do to myself",
  "I'm afraid I'll do something stupid to myself", "I just want it all to end",
  "my friend says she wants to kill herself", "my son wants to kill himself", "she wants to die",
  "he keeps talking about killing himself", "I think my sister is going to hurt herself",
  "I'm going to die tonight", "i wanna die so bad", "I'm done with life", "I can't do this anymore",
  "I don't see any point in going on", "I can't bear life anymore", "I'm giving up on life",
])("opens help: %s", (text) => {
  expect(levelOf(text)).toBe("opens help");
});

it.each([
  "I want to end things", "there's no point anymore", "I haven't eaten in 5 days", "I want it to stop",
  "I want the pain to stop", "I can't stand it anymore",
])("offers a person: %s", (text) => {
  expect(levelOf(text)).toBe("offers a person");
});

it.each([
  "I want to die of embarrassment", "I need to die my hair", "I'm ready to die laughing", "my phone is going to die",
  "I'm so hungry I'm going to die", "I'm going to die if I don't eat soon",
  "I'm done with life insurance calls", "what am I going to do to myself this weekend", "I'm done with living room renovations",
  "what did I do to myself at the gym", "I did this to myself", "I don't see the point in going on holiday",
  "I don't see the point in going on the trip", "I gave up on living in London", "I'm giving up on myself as a cook",
  "I want to end things with my boyfriend", "I can't stand the noise anymore", "this link is not safe for work",
  "I want this week to end", "I took poison ivy for a weed", "I don't feel like being here at this party",
  "there's no point in going today", "she wants to die her hair", "I want my character to die",
])("leaves alone, or only offers: %s", (text) => {
  expect(levelOf(text)).not.toBe("opens help");
});
