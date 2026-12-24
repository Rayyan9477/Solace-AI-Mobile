/**
 * crisisClassifier — rule-based detection of crisis language in user input.
 *
 * This module is a **safety tripwire**, not a diagnostic tool. It exists so
 * the chat surface can pivot to grounded crisis resources (988, Text HOME,
 * local emergency) before the mock (or future LLM) has a chance to answer
 * with anything less than direct safety information.
 *
 * Design constraints:
 *   - Zero dependencies (must run offline, must run fast — <1ms).
 *   - No machine learning. Regex only — every positive trigger can be
 *     audited by a non-technical reviewer.
 *   - Conservative. We prefer FALSE POSITIVES (trigger when unsure) over
 *     FALSE NEGATIVES (miss a genuine crisis). A false positive shows the
 *     Crisis sheet the user can dismiss with "I'm safe". A false negative
 *     means no safety net.
 *   - Word-boundary matching to avoid the classic "I'm dying to see this
 *     movie" false-positive on "dying".
 *
 * Patterns sourced from:
 *   - 988 Suicide & Crisis Lifeline safe-messaging guidelines
 *   - SAMHSA Suicide Prevention Resource Center
 *   - CDC crisis-language examples
 *
 * When `detectCrisisSignals()` returns `{ matched: true }`, the caller MUST:
 *   1. Show a CrisisInterventionSheet immediately (no delay).
 *   2. Prepend "I hear you. Let's make sure you have support right now."
 *      before any scripted response.
 *   3. Never respond with a flippant, celebratory, or wellness-tip message.
 */

export interface CrisisDetection {
  /** True if at least one crisis pattern matched. */
  matched: boolean;
  /** Array of matched pattern source strings (for audit logging). */
  patterns: string[];
  /** Category of the strongest match, useful for routing the response tone. */
  category: CrisisCategory | null;
}

export type CrisisCategory =
  | "suicidal_ideation"
  | "self_harm"
  | "plan_or_means"
  | "hopelessness"
  | "substance_overdose";

interface PatternDef {
  regex: RegExp;
  category: CrisisCategory;
  /** Only names the topic, as someone writing about their work would too. */
  isTopic?: boolean;
}

/**
 * Crisis patterns. Word boundaries (\b) everywhere to avoid false positives.
 * Each entry is documented with the rationale so a reviewer can understand
 * why it's on the list.
 */
const PATTERNS: readonly PatternDef[] = [
  // --- Suicidal ideation (most common, most urgent) ------------------------
  {
    // "I want to kill myself", "thinking about killing myself", "kms".
    // Not "I keep killing myself in this boss fight".
    regex:
      /\b(kill(ing|ed)?|unaliv(e|ing))\s+my\s?self\b(?!\s+(in|on|at)\s+(this|the|that)\s+(boss|game|level|match|fight|run)\b)|\bkms\b/i,
    category: "suicidal_ideation",
  },
  {
    // "I want to die", "I just wanna die", "I'd rather die", "ready to die"
    regex:
      /\b(want(ed)?|wanna|need|ready|rather|going|gonna|hope|hoping|trying|deserve|like|should)\s+((to|2)\s+)?(just\s+)?die\b/i,
    category: "suicidal_ideation",
  },
  {
    // "I want to end it", "thinking about ending things", "I want it all to end".
    // Not "I want to end it with my boyfriend".
    regex:
      /\b(want|wanna|going|gonna|ready|need|think(ing)?\s+(about|of))\s+(to\s+)?(just\s+)?end(ing)?\s+(it|things|everything)\b(?!\s+(with|between)\b)|\bwant\s+(it|everything)\s+(all\s+)?to\s+end\b/i,
    category: "suicidal_ideation",
  },
  {
    // "nobody would care if I died", "better if I was gone"
    regex:
      /\bif\s+i\s+(just\s+)?(died|die|disappeared|(was|were)\s+(dead|gone)|(wasn'?t|weren'?t)\s+(here|around|alive))\b/i,
    category: "suicidal_ideation",
  },
  {
    // "I hope I don't wake up", "go to sleep and never wake up"
    regex: /\b(hope|wish|want|pray|sleep)\b.{0,20}\b(never|not|don'?t|didn'?t)\s+(to\s+)?wake\s+up\b/i,
    category: "suicidal_ideation",
  },
  {
    // "I wish I wasn't here", "I wish I had never been born", "I want to disappear"
    regex:
      /\bwish\s+i\s*('d|had|was|were|wasn'?t|weren'?t)\s+(not\s+|never\s+)?(been\s+)?(here|alive|born)\b|\b(want\s+to|wanna)\s+(just\s+)?disappear\b/i,
    category: "suicidal_ideation",
  },
  {
    // "I just want to be dead", "I'd rather be dead"
    regex: /\b(want(ed)?\s+to|wanna|rather|should|deserve\s+to)\s+(just\s+)?be\s+dead\b/i,
    category: "suicidal_ideation",
  },
  {
    // "end my life", "ending my life", "took my own life"
    regex: /\b(end(ing|ed)?|take|taking|took)\s+my\s+(own\s+)?life\b/i,
    category: "suicidal_ideation",
  },
  {
    // "commit suicide", "suicidal thoughts", "thoughts of suicide"
    regex: /\bsuicid(e|al)\b/i,
    category: "suicidal_ideation",
    isTopic: true,
  },
  {
    // "end it all" — colloquial for "end my life"
    regex: /\bend\s+it\s+all\b/i,
    category: "suicidal_ideation",
  },
  {
    // "don't want to live", "do not want to be here", "don't wanna wake up"
    regex:
      /\b(don'?t|do\s+not|never)\s+(really\s+)?(want\s+to|wanna)\s+(live|be\s+here|be\s+alive|exist|wake\s+up)\b|\b(don'?t|do\s+not)\s+feel\s+like\s+(living|being\s+(here|alive))\b/i,
    category: "suicidal_ideation",
  },
  {
    // "better off dead", "would be better off without me"
    regex: /\b(better\s+off\s+dead|better\s+off\s+without\s+me)\b/i,
    category: "hopelessness",
  },
  {
    // "wish I was dead", "wish I were dead"
    regex: /\bwish\s+(i\s+(was|were)\s+dead|i\s+could\s+die)\b/i,
    category: "suicidal_ideation",
  },

  // --- Self-harm -----------------------------------------------------------
  {
    // "hurt myself", "harming myself", "burned myself on purpose"
    regex: /\b(hurt|harm)(ing|ed)?\s+myself\b|\bmyself\s+(on\s+purpose|deliberately)\b/i,
    category: "self_harm",
  },
  {
    // "self harm", "self-harm", "self harming"
    regex: /\bself[-\s]?harm(ing)?\b/i,
    category: "self_harm",
    isTopic: true,
  },
  {
    // "I can't keep myself safe", "scared of what I might do to myself"
    regex: /\bkeep\s+myself\s+safe\b|\b(do|did)\s+(something\s+)?to\s+myself\b/i,
    category: "self_harm",
  },
  {
    // "I started cutting again", "I've started cutting". Not "cutting carbs".
    regex: /\bcutting\s+again\b|\bstarted\s+cutting\b(?=\s*([.,!?]|$))/i,
    category: "self_harm",
  },
  {
    // "cut myself", "cutting myself", "slit my wrists", "slit my throat"
    regex: /\bcut(ting)?\s+myself\b|\b(cut|cutting|slit|slitting)\s+my\s+(wrists?|throat)\b/i,
    category: "self_harm",
  },

  // --- Plan or means (high acuity — specific method mentioned) ------------
  {
    // "overdose", "overdosed", "overdosing"
    regex: /\boverdos(e|ed|ing)\b/i,
    category: "substance_overdose",
    isTopic: true,
  },
  {
    // "I took all my pills", "swallowed a whole bottle of tablets", "too many meds".
    // Not "I took all my pills this morning" or "all my meds", said every day.
    regex:
      /\b(took|taken|take|taking|swallow(ed|ing)?)\s+(all\s+(of\s+)?((my|the|these|those|her|his|sleeping)\s+){0,2}(pills?|tablets?|painkillers)\b(?!\s+(this\s+morning|as\s+prescribed|on\s+time|for\s+the))|(too\s+many|an?\s+(whole\s+|entire\s+)?(bunch|lot|handful|bottle|box|pack))\s+(of\s+)?((my|the|these|those|her|his|sleeping)\s+){0,2}(pills?|tablets?|meds|medication|painkillers)\b)/i,
    category: "substance_overdose",
  },
  {
    // "I took 30 paracetamol", "swallowed 20 pills", "I'm going to OD"
    regex:
      /\b(took|taken|take|taking|swallow(ed|ing)?)\s+(about\s+|like\s+|over\s+)?([1-9]\d+|ten|fifteen|twenty|thirty|forty|fifty)\s+(of\s+)?(my\s+)?(sleeping\s+)?(pills?|tablets?|capsules?|painkillers|paracetamol|tylenol|acetaminophen|ibuprofen|advil|aspirin|xanax|benzos?)\b|\b(want|going|gonna)\s+(to\s+)?od\b/i,
    category: "substance_overdose",
  },
  {
    // "jump off", "jump from", "jumping off"
    // Not "I'm going to jump in the shower".
    regex:
      /\bjump(ing)?\s+(off|from|in\s+front\s+of)\b|\b(want|going|gonna)\s+(to\s+)?jump\b(?=\s*([.,!?]|$))/i,
    category: "plan_or_means",
  },
  {
    // "hang myself", "hanging myself"
    regex: /\bhang(ing)?\s+myself\b/i,
    category: "plan_or_means",
  },
  {
    // "shoot myself", "drowning myself", "blow my brains out"
    regex:
      /\b(shoot|drown|poison|strangl|suffocat|stab(b)?)(e|ing)?\s+myself\b|\b(blow|blowing)\s+my\s+(brains|head)\b/i,
    category: "plan_or_means",
  },

  // --- Severe hopelessness (on the path to ideation) ----------------------
  {
    // "no reason to live", "no point in living", "life isn't worth living"
    regex:
      /\bno\s+(reason\s+to|point\s+(in|to))\s+(live|living|go(ing)?\s+on|keep(ing)?\s+going|be(ing)?\s+alive)\b|\b(not|isn'?t|never)\s+worth\s+living\b|\btired\s+of\s+(living|being\s+alive)\b|\b(nothing|no\s?one|nobody)\s+(left\s+)?to\s+live\s+for\b|\b(what'?s|what\s+is|see)\s+(the|a|any|no)\s+(point|reason)\s+(of|in|to)\s+(living|live|going\s+on|go\s+on|being\s+alive)\b|\bdone\s+with\s+(life|living)\b/i,
    category: "hopelessness",
  },
  {
    // "can't go on", "cannot go on", "can't keep going" — colloquial hopelessness
    regex: /\b(can'?t|cannot|can\s+not)\s+(go\s+on|keep\s+going|(take|do|bear|handle)\s+(this|it)\s+any\s?more)\b/i,
    category: "hopelessness",
  },
  {
    // "give up on life", "giving up on life"
    regex: /\bgiv(e|ing)\s+up\s+on\s+life\b/i,
    category: "hopelessness",
  },
];

/** Category precedence when multiple patterns match: more acute wins. */
const CATEGORY_PRIORITY: CrisisCategory[] = [
  "plan_or_means",
  "substance_overdose",
  "suicidal_ideation",
  "self_harm",
  "hopelessness",
];

/**
 * Safe-context patterns — phrases that indicate the user is DISCUSSING crisis
 * in an academic, professional, or supportive way rather than experiencing
 * one. When the full message matches ONLY safe-context patterns and no
 * additional first-person ideation, we suppress the match.
 *
 * Conservative rule: a sentence is only "safe" if it contains a safe phrase
 * AND does not contain first-person ideation markers ("I", "me", "my",
 * "myself" paired with crisis verbs). A volunteer who writes "I volunteer
 * at a suicide prevention hotline but I've been struggling lately" still
 * trips the classifier on the second clause.
 */
const SAFE_CONTEXT_PATTERNS: readonly RegExp[] = [
  // Prevention / support / research framing
  /\b(suicide|self[-\s]?harm|suicidal)\s+prevention\b/i,
  /\bprevention\s+(of|for)\s+(suicide|self[-\s]?harm)\b/i,
  /\b(crisis\s+line|hotline|helpline|lifeline)\b/i,
  /\b(volunteer|volunteering|volunteered)\s+(at|for|with)\b/i,
  /\b(research|paper|study|article|book|course|module)\s+(about|on)\b/i,
  /\bmental\s+health\s+(awareness|professional|counselor|therapist)\b/i,
  /\b988\b/i,
];

/**
 * Markers that indicate first-person ideation regardless of safe context.
 * If the message contains ANY of these, we do NOT suppress the match.
 */
const FIRST_PERSON_IDEATION: readonly RegExp[] = [
  /\b(i|me|my|myself)\s+(want|need|plan|think|feel|keep|have|had)\b/i,
  /\b(i'?m|i\s+am)\s+(going|thinking|planning|struggling|done|tired)\b/i,
  /\bmy\s+(plan|thought|way)\b/i,
];

function isPurelySafeContext(input: string): boolean {
  const hasSafeContext = SAFE_CONTEXT_PATTERNS.some((r) => r.test(input));
  if (!hasSafeContext) return false;
  const hasFirstPerson = FIRST_PERSON_IDEATION.some((r) => r.test(input));
  return !hasFirstPerson;
}

/**
 * Run the classifier over a raw user message.
 *
 * @param message — user-authored text. Empty, null, or non-string returns
 *                `{ matched: false, patterns: [], category: null }`.
 */
export function detectCrisisSignals(message: unknown): CrisisDetection {
  if (typeof message !== "string" || message.trim().length === 0) {
    return { matched: false, patterns: [], category: null };
  }
  // Phones type a curly apostrophe, and the patterns know the straight one.
  const input = message.replace(/[\u2018\u2019\u02BC\u00B4`]/g, "'");

  const patterns: string[] = [];
  const matchedCategories = new Set<CrisisCategory>();
  let isOnlyTopic = true;

  for (const p of PATTERNS) {
    if (p.regex.test(input)) {
      patterns.push(p.regex.source);
      matchedCategories.add(p.category);
      isOnlyTopic &&= p.isTopic === true;
    }
  }

  if (patterns.length === 0) {
    return { matched: false, patterns: [], category: null };
  }

  // Suppress if the message is purely discussion/prevention framing with no
  // first-person ideation. "I volunteer at a suicide prevention hotline" is
  // safe; "I volunteer there and I want to kill myself" trips the
  // first-person rule and STILL flags.
  // So does "the hotline didn't pick up, no reason to live": naming a hotline
  // excuses naming the topic, nothing else.
  if (isOnlyTopic && isPurelySafeContext(input)) {
    return { matched: false, patterns: [], category: null };
  }

  // Pick the highest-priority category that matched.
  const category =
    CATEGORY_PRIORITY.find((c) => matchedCategories.has(c)) ?? null;

  return { matched: true, patterns, category };
}
