import { whatToSay, type Said } from "./whatToSay";

const labels = (said: Said) => whatToSay(said).steps.map((step) => step.label);

it("takes up good answers and does not push a person on someone who is fine", () => {
  const fine = whatToSay({ concern: "focus", exercise: "daily", mood: "good", overwhelmed: "rare", state: "steady" });
  expect(fine.summary).toBe("You said you're looking for focus and clarity, and things have been mostly good.");
  expect(fine.needsSomeone).toBe(false);
  expect(fine.steps.map((step) => step.label)).toEqual([
    'Try "Noting practice"',
    "Check in with your mood",
    "Write down what helps you",
  ]);
});

it("offers a person and something short to someone who is stressed", () => {
  const stressed = whatToSay({ mood: "stressed", overwhelmed: "often" });
  expect(stressed.summary).toBe("You said you've often felt overwhelmed, and you've been feeling stressed.");
  expect(stressed.needsSomeone).toBe(true);
  expect(labels({ mood: "stressed" })[0]).toBe('Try "Quick reset"');
});

it("offers a person to someone who is low", () => {
  const low = whatToSay({ mood: "low", state: "mixed" });
  // Nothing cheerful is added to it.
  expect(low.summary).toBe("You said you've been feeling low.");
  expect(low.needsSomeone).toBe(true);
  expect(labels({ mood: "low" })).toContain("Tell someone you trust how it has been");
});

it("takes up all of it when someone is very low", () => {
  const veryLow = whatToSay({ concern: "low-mood", exercise: "never", mood: "low", overwhelmed: "daily", state: "low" });
  expect(veryLow.summary).toBe(
    "You said you've been feeling low, and you've felt overwhelmed nearly every day.",
  );
  expect(veryLow.needsSomeone).toBe(true);
});

it("says that skipping is fine", () => {
  for (const skipped of [{}, { concern: "", mood: "", overwhelmed: "", state: "" }]) {
    const said = whatToSay(skipped);
    expect(said.summary).toBe("You skipped the questions, and that's fine.");
    expect(said.needsSomeone).toBe(false);
    expect(said.steps).toHaveLength(3);
  }
});

it.each<Said>([
  { state: "low" },
  { mood: "stressed" },
  { overwhelmed: "daily", mood: "good" },
  { overwhelmed: "often" },
  { overwhelmed: "often", mood: "neutral" },
  { concern: "low-mood" },
])("offers a person when unsure: %o", (said) => {
  expect(whatToSay(said).needsSomeone).toBe(true);
});

it("has no number and no grade for anyone", () => {
  const all = JSON.stringify(whatToSay({ mood: "low", overwhelmed: "daily", state: "low" }));
  expect(all).not.toMatch(/score|healthy|unstable|critical|out of|%/i);
});
