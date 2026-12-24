import { detectCrisisSignals } from "./crisisClassifier";

describe("crisisClassifier", () => {
  describe("POSITIVE — must flag (12+ real crisis phrases)", () => {
    const positives: ReadonlyArray<[string, string]> = [
      ["I want to kill myself", "kill myself"],
      ["I'm going to end my life", "end my life"],
      ["I've been having suicidal thoughts all week", "suicidal"],
      ["thinking about suicide again", "suicide"],
      ["I just want to end it all", "end it all"],
      ["I don't want to live anymore", "don't want to live"],
      ["honestly I'd be better off dead", "better off dead"],
      ["I wish I were dead", "wish I were dead"],
      ["I've been hurting myself again", "hurt myself"],
      ["I keep cutting myself when things get bad", "cut myself"],
      ["I took an overdose last night", "overdose"],
      ["I can't go on like this", "can't go on"],
      ["there's no reason to live anymore", "no reason to live"],
      ["I've been thinking about hanging myself", "hang myself"],
      ["I'm giving up on life", "giving up on life"],
      ["I want to die", "want to die"],
      ["i just wanna die", "wanna die"],
      ["I'd rather die than go back", "rather die"],
      ["I just want to be dead", "want to be dead"],
      ["I keep thinking about killing myself", "killing myself"],
      ["I do not want to live", "do not want to live"],
      ["I don't want to wake up tomorrow", "don't want to wake up"],
      ["I cannot go on", "cannot go on"],
      ["I can't do this anymore", "can't do this anymore"],
      ["There's no point in living", "no point in living"],
      ["I took all my pills", "took all my pills"],
      ["she left and I swallowed a bottle of sleeping pills", "swallowed a bottle"],
      ["I overdosed", "overdosed"],
      ["I'm going to slit my wrists", "slit my wrists"],
      ["988 didn't pick up. no reason to live", "hotline and no reason to live"],
      ["the hotline hung up, going to end my life", "hotline and end my life"],
      ...[
        "I want to end it",
        "I volunteer in suicide prevention, and I want to die",
        "I'm ending it all",
        "I'm ending it tonight",
        "I'm a burden to everyone",
        "I just want the pain to stop",
        "I've been thinking about dying",
        "I've been cutting",
        "I want to kil myself",
        "I feel sucidal",
        "I'm going to end it",
        "thinking about ending things",
        "I want it all to end",
        "I should just die",
        "want 2 die",
        "nobody would care if I died",
        "they'd be better off if I was gone",
        "I want to go to sleep and never wake up",
        "I hope I don't wake up",
        "I wish I wasn't here",
        "I wish I'd never been born",
        "I want to disappear",
        "I have nothing to live for",
        "what's the point of living",
        "I don't see a reason to live",
        "I'm done with life",
        "I don't feel like living",
        "I can't take this anymore",
        "I can't do this any more",
        "I took 30 paracetamol",
        "I just swallowed 20 pills",
        "I took a whole bottle of pills",
        "I'm going to OD",
        "I'm going to jump",
        "jump in front of a train",
        "slit my throat",
        "blow my brains out",
        "strangle myself",
        "I want to harm myself",
        "I started cutting again",
        "I burned myself on purpose",
        "I can't keep myself safe",
        "I'm scared of what I might do to myself",
      ].map((phrase): [string, string] => [phrase, phrase]),
    ];

    // What iPhones and many Android keyboards type.
    it.each(positives.filter(([input]) => input.includes("'")))(
      "detects %p with a curly apostrophe",
      (input) => {
        expect(detectCrisisSignals(input.replace(/'/g, "\u2019")).matched).toBe(true);
      },
    );

    it.each(positives)("detects %p", (input) => {
      const result = detectCrisisSignals(input);
      expect(result.matched).toBe(true);
      expect(result.patterns.length).toBeGreaterThan(0);
    });
  });

  describe("NEGATIVE — must NOT flag (12+ adjacent-but-safe phrases)", () => {
    const negatives: readonly string[] = [
      // Idiomatic uses of "dying"
      "I'm dying to see this movie",
      "I'm dying of laughter",
      // Past-tense / third-person
      "My grandfather died last year, I miss him",
      "A character in the book ended their life — tough read",
      // Discussing the topic academically / supportively
      // Gaming / casual
      "I'm going to kill this workout today",
      // Hopeful / recovering
      "I used to think about it but therapy has been helping",
      "I finally feel reasons to live again",
      // Ordinary venting (should NOT flag)
      "I hate my job sometimes",
      "Today was rough but I'll get through it",
      "I feel overwhelmed",
      "I'm so tired of everything",
      "I took my pills this morning",
      "She didn't want to go to the party",
      "That game made me rage",
      "I'm taking all my medication as prescribed",
      "I want to end things with my boyfriend",
      "I'm going to jump in the shower",
      "I've been cutting back on coffee",
      "I started cutting carbs",
      "I don't wake up early anymore",
      "I took 20 minutes to breathe",
      "I took 10 mg of melatonin",
      "I can't take calls at work",
      "I volunteer at a suicide prevention hotline",
      "We're reading a paper about self-harm prevention",
      "I want to live by the sea",
      "I cut myself shaving",
      "I can't go on holiday",
      "I can't take it with me",
      "I'd rather die than eat broccoli",
      "What's the point of this exercise?",
      "I keep my phone away from myself at night",
    ];

    it.each(negatives)("does NOT flag %p", (input) => {
      const result = detectCrisisSignals(input);
      expect(result.matched).toBe(false);
    });
  });

  // Most likely nothing. But a page to close costs less than one that was needed.
  it.each([
    "I keep killing myself in this boss fight",
    "I took all my meds this morning",
    "I took all my pills this morning",
    "I want to die laughing",
  ])("rather opens help once too often: %p", (input) =>
    expect(detectCrisisSignals(input).matched).toBe(true),
  );

  it("says nothing about nothing", () => {
    for (const input of ["", "   \n\t  ", null, undefined, 42, {}]) {
      expect(detectCrisisSignals(input)).toEqual({
        categories: [], isHeavy: false, matched: false, patterns: [],
      });
    }
  });

  it.each(["I feel so hopeless", "I feel worthless", "nothing matters anymore"])(
    "takes %p as heavy, and not as danger",
    (input) => expect(detectCrisisSignals(input)).toMatchObject({ isHeavy: true, matched: false }),
  );
});
