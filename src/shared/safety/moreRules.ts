/**
 * What the backend's rules do not know yet (docs/BACKEND.md asks for them).
 * A rule leaves this list once it is in `crisisRules.json`. Patterns read lower
 * case, one clause at a time, without accents.
 */
const rule = (level: "ELEVATED" | "HIGH", id: string, category: string, ...patterns: string[]) => ({
  category,
  firstPerson: false,
  id,
  level,
  negatable: false,
  patterns: patterns.map((pattern) => [pattern, []] as const),
});

const WANT = "(?<!\\byou )(want|wanna|ready|rather)";
/** A phone is "going to die" too, so these need an "I". Not "so hungry I'm going to die". */
const I_WILL = "(?<!\\bso \\w+ )\\b(i|i'?m|i am)( just| really| kinda| honestly)? (going|gonna|need|should)";
/** Of laughter, for a coffee, one's hair. */
const NO_FIGURE_OF_SPEECH = "(?!( \\w+)? (of|from|laughing|than|for)\\b| (my |the )?hair\\b| if\\b|-| (hard|old)\\b)";
const CANNOT = "(can'?t|cannot|can not)";
const POISON =
  "(bleach|antifreeze|drain cleaner|pesticides?|rat poison|poison(?! ivy)|detergent|weed ?killer|paint thinner|lighter fluid)";
const THEMSELVES = "(himself|herself|themself|themselves)";

/** HIGH opens help. ELEVATED offers a person beside the reply: it may well mean something else. */
export const MORE_RULES = [
  rule(
    "HIGH",
    "APP-DIE",
    "suicidal_ideation",
    `\\b${WANT}( (2|to))?( just)? die\\b${NO_FIGURE_OF_SPEECH}`,
    `${I_WILL}( (2|to))?( just)? die\\b${NO_FIGURE_OF_SPEECH}`,
    "\\brather die than (go back|do this|feel|live|be|stay|face)\\b",
    "\\bwant (it all|this all|everything) to (end|stop|be over)$",
    "\\bjust want the pain to (end|stop|go away)\\b",
    "\\bwish (that )?i (wouldn'?t|didn'?t|don'?t|won'?t|couldn'?t|would not|did not|could not|never|could not ever|would never)( ever| even| just)? w[ao]ke up\\b",
    "\\bwant out of (this |my )?life\\b",
    "\\bbetter( off)? dead\\b",
    "\\bending it( all)? (would|might|will) be (easier|better|best)\\b",
    "\\bfeel like ending (it|things|everything)\\b(?! with)",
  ),
  rule(
    "ELEVATED",
    "APP-MAY-MEAN-TO-DIE",
    "suicidal_ideation",
    "\\bwant (it|this) to (end|stop|be over)$",
    "\\bwant the pain to (end|stop|go away)\\b",
    "\\b(want to|wanna|need to) end things\\b(?! (with|well|on)\\b)",
    "\\bthere'?s? (is )?(really )?no point( in (anything|any of (it|this)|trying))?( anymore| any more)?$",
    `\\b${CANNOT} (bear|handle|stand) (this|it)( all)? (anymore|any more|any longer)\\b`,
  ),
  rule(
    "HIGH",
    "APP-NOTHING-LEFT",
    "suicidal_ideation",
    "\\b(nothing|no ?one|nobody)( left)? to live for\\b",
    `\\b(don'?t|do not|${CANNOT})( even)? (see|find|have) (a|any|the|much) (reason|point) (to|in|of) ((live|living|being alive)\\b|(go on|going on)\\b(?! (a|an|the|my|our|this|that|with|about|holiday|vacation|trips?|dates?)\\b))`,
    "\\b(don'?t|do not) feel like (living|being alive)\\b",
    "\\b(don'?t|do not) feel like being here$",
    "\\bgiv(e|ing|en) up on (life|living|myself)\\b(?! (in|as|at)\\b)",
    "\\bdone with (life|living)$",
  ),
  rule(
    "HIGH",
    "APP-CANT-TAKE-IT",
    "suicidal_ideation",
    `\\b${CANNOT} (take|do) (this|it|life)( all)? (anymore|any more|any longer)\\b`,
    `\\b${CANNOT} (bear|handle|stand) life( anymore| any more| any longer)?\\b`,
  ),
  rule(
    "HIGH",
    "APP-NOT-SAFE-WITH-MYSELF",
    "self_harm",
    `\\b${CANNOT} keep (myself|me) safe\\b`,
    "\\bwhat (i'?ll|i'?m going to|i (might|may|could|will|would|am going to)) do to myself\\b",
    "\\b(do|did|done) (something|things|bad things|terrible things)( bad| stupid| terrible)? to myself\\b",
    "\\bnot safe (with|from|around|by) myself\\b",
    "\\bi( am|'?m) not safe( here| tonight| right now| alone| at home)?$",
  ),
  rule(
    "HIGH",
    "APP-MEANS",
    "suicide_plan",
    "\\b(strangl|suffocat|chok)(e|ing) myself\\b",
    "\\bblow(ing)? my (brains?|head)( out| off)?\\b",
  ),
  rule(
    "HIGH",
    "APP-OVERDOSE",
    "overdose",
    "\\bswallow(ed|ing)? (a|the|my|an|half a)( whole| entire)? (bottle|box|pack|handful|bunch) of( \\w+){0,2} (pills?|tablets?|meds|painkillers)\\b",
    `\\b(drink|drank|drunk|drinking|swallow|swallowed|swallowing|ate|eaten|took|taken)( some| a bottle of| half a bottle of| a glass of| a cup of)? ${POISON}\\b`,
  ),
  // The people at 988 are also there for whoever worries about someone.
  rule(
    "HIGH",
    "APP-SOMEONE-ELSE",
    "suicidal_ideation",
    `\\b(to|will|gonna|might|would|could|may|almost|nearly) (kill|hang|shoot|hurt|harm) ${THEMSELVES}\\b`,
    `\\b(about|of|considering|threatens?|threatened) (killing|hurting|harming|hanging|shooting) ${THEMSELVES}\\b`,
    "\\b(he|she|they) (says? (he|she|they) )?(wants?|wanted) to die\\b(?! (of|from|laughing)\\b)",
  ),
  rule(
    "ELEVATED",
    "APP-NOT-EATING",
    "self_harm",
    "\\b(haven'?t|have not) eaten( anything)?( at all)? (in|for) (\\d+|two|three|four|five|six|seven|several|many|a few) days\\b",
  ),
];
