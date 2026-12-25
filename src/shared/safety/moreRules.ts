/**
 * What the backend's rules do not know yet (docs/BACKEND.md asks for them).
 * A rule leaves this list once it is in `crisisRules.json`. Patterns read lower
 * case, one clause at a time, without accents.
 */
const rule = (id: string, category: string, ...patterns: string[]) => ({
  category,
  firstPerson: false,
  id,
  level: "HIGH" as const,
  negatable: false,
  patterns: patterns.map((pattern) => [pattern, []] as const),
});

const WANT = "(want|wanna|ready|rather)";
/** A phone is "going to die" too, so these need an "I". */
const I_WILL = "(i|i'?m|i am)( just| really| kinda| honestly)? (going|gonna|need|should)";
/** Of laughter, of embarrassment, for a coffee. */
const NO_FIGURE_OF_SPEECH = "(?!( \\w+)? (of|from|laughing|than|for)\\b)";
const DOING = "(did|do|might do|could do|will do|am going to do)";

export const MORE_RULES = [
  rule(
    "APP-DIE",
    "suicidal_ideation",
    `\\b${WANT}( (2|to))?( just)? die\\b${NO_FIGURE_OF_SPEECH}`,
    `\\b${I_WILL}( (2|to))?( just)? die\\b${NO_FIGURE_OF_SPEECH}`,
    "\\brather die than (go back|do this|feel|live|be|stay|face)\\b",
    "\\bwant (it|this|everything)( all)? to (end|stop|be over)$",
    "\\bwant the pain to (end|stop|go away)\\b",
  ),
  rule(
    "APP-NOTHING-LEFT",
    "suicidal_ideation",
    "\\b(nothing|no ?one|nobody)( left)? to live for\\b",
    "\\b(don'?t|do not|can'?t|cannot)( even)? (see|find|have) (a|any|the|much) (reason|point) (to|in|of) (live|living|go on|going on|being alive)\\b",
    "\\b(don'?t|do not) feel like (living|being (here|alive))\\b",
    "\\bgiv(e|ing|en) up on (life|living|myself)\\b",
    "\\bdone with (life|living)\\b",
  ),
  rule(
    "APP-CANT-TAKE-IT",
    "suicidal_ideation",
    "\\b(can'?t|cannot|can not) (take|do|bear|handle|stand) (this|it|life)( all)? (anymore|any more|any longer)\\b",
  ),
  rule(
    "APP-NOT-SAFE-WITH-MYSELF",
    "self_harm",
    "\\b(can'?t|cannot|can not) keep (myself|me) safe\\b",
    `\\b${DOING} (something )?to myself\\b`,
    "\\bnot safe (with|from) myself\\b",
  ),
  rule(
    "APP-MEANS",
    "suicide_plan",
    "\\b(strangl|suffocat|chok)(e|ing) myself\\b",
    "\\bblow(ing)? my (brains?|head)( out| off)?\\b",
  ),
  rule(
    "APP-OVERDOSE",
    "overdose",
    "\\bswallow(ed|ing)? (a|the|my|an|half a)( whole| entire)? (bottle|box|pack|handful|bunch) of( \\w+){0,2} (pills?|tablets?|meds|painkillers)\\b",
  ),
];
