import { describeSession } from "./session";

const MINUTE = 60_000;
const say = (minute: number, text: string, role: "user" | "ai" = "user") => ({
  role,
  text,
  timestamp: minute * MINUTE,
});

it("is about the last talk, not one from yesterday in the same conversation", () => {
  const facts = describeSession([
    say(0, "I want to kill myself"),
    say(1, "I hear you", "ai"),
    say(1500, "Hello again"),
    say(1512, "Welcome back", "ai"),
  ]);
  expect(facts).toEqual({ endedAt: 1512 * MINUTE, hadCrisis: false, startedAt: 1500 * MINUTE });
});

it("remembers a crisis, whether the words or the service showed it", () => {
  expect(describeSession([say(0, "I want to end my life"), say(1, "ok")])?.hadCrisis).toBe(true);
  expect(describeSession([say(0, "it is all a bit much")], Date.now())?.hadCrisis).toBe(true);
  // What Solace says about help is no sign of one.
  expect(describeSession([say(0, "hi"), say(1, "if you want to die, call 988", "ai")])?.hadCrisis).toBe(false);
});

it("has nothing to say about a conversation nobody has started", () => {
  expect(describeSession([])).toBeNull();
  expect(describeSession([say(0, "Hello, I'm Solace", "ai")])).toBeNull();
});
