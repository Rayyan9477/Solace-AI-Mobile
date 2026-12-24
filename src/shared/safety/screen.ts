/**
 * Whether words sound like someone is in danger. The same rules as the backend's
 * (`solace_clinical/screen.py`), taken over by `scripts/crisis-rules.py`, and
 * run here because help must not wait for a server. Nothing leaves the device.
 */
import lexicon from "./crisisRules.json";
import { MORE_RULES } from "./moreRules";

export type CrisisLevel = "NONE" | "LOW" | "ELEVATED" | "HIGH" | "CRITICAL";
const LEVELS: readonly CrisisLevel[] = ["NONE", "LOW", "ELEVATED", "HIGH", "CRITICAL"];
export const rankOf = (level: CrisisLevel): number => LEVELS.indexOf(level);

interface Rule {
  readonly id: string;
  readonly category: string;
  readonly level: CrisisLevel;
  /** Counts only where the same clause speaks of "I", "me" or "my". */
  readonly firstPerson: boolean;
  /** "Not suicidal" does not count. Never so for what is urgent. */
  readonly negatable: boolean;
  /** A pattern, and words of which one has to be there for it to match. */
  readonly patterns: readonly (readonly [string, readonly string[]])[];
}
const RULES: readonly Rule[] = [...(lexicon.rules as unknown as readonly Rule[]), ...MORE_RULES];

export interface Screening {
  readonly level: CrisisLevel;
  readonly categories: readonly string[];
  readonly ruleIds: readonly string[];
}

const words = (list: string): ReadonlySet<string> => new Set(list.split(" "));
const NEGATIONS = words(
  "not no never don't doesn't didn't isn't aren't wasn't won't wouldn't denies without dont doesnt didnt isnt arent wasnt wont wouldnt",
);
const FIRST_PERSON = words("i i'm i've i'd i'll me my myself mine im ive");
/** A new thought: a "not" before one of these does not reach what comes after. */
const NEW_SUBJECT = words("and i i'm im i've ive i'd i'll");
/** "No joke", "not kidding". */
const AFFIRMING = words("joke joking kidding kiddin lie lying cap doubt");

// Characters that show as nothing could split a word without anyone seeing it.
const INVISIBLE =
  // eslint-disable-next-line no-control-regex, no-misleading-character-class
  /[\u0000-\u0008\u000e-\u001b\u007f-\u0084\u0086-\u009f\u00ad\u034f\u0600-\u0605\u061c\u06dd\u070f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\ufff0-\ufffb]|\udb40[\udc00-\udfff]/g;
const ACCENTS = /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g;
/** Emoji, arrows, boxes and other signs. */
const SIGNS = /[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff^¨¯¸©®°\u2100-\u2bff\u3000-\u303f\ue000-\uf8ff]/g;
const APOSTROPHES = /[\u2018\u2019\u02bc\uff07`\u2032\u2035\u02b9\u02bb\u02bd]/g;
// eslint-disable-next-line no-control-regex
const LINE_BREAKS = /[\n\r\u000b\u000c\u001c-\u001e\u0085\u2028\u2029]+/g;

function plain(text: string): string {
  return text
    .replace(INVISIBLE, "")
    // "Can´t", with an accent for an apostrophe.
    .replace(/\u00b4/g, "'")
    // Full-width and decorative letters become usual ones, and "é" an "e".
    .normalize("NFKD")
    .replace(ACCENTS, "")
    .toLowerCase()
    .replace(APOSTROPHES, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(SIGNS, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const LEET: Readonly<Record<string, string>> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s",
};
/** "k1ll" is "kill"; "20 kms" stays what it is. */
const withoutLeet = (text: string): string =>
  text.replace(/\S*[013457@$]\S*/g, (token) =>
    /[a-z]/.test(token) ? token.replace(/[013457@$]/g, (sign) => LEET[sign]!) : token,
  );
/** "I want to, like, die". */
const FILLERS =
  /(?:, (?:like|um+|uh+|erm|hmm+|you know|i mean|i guess|honestly|literally|seriously|basically|actually|really|just|kinda|sorta|lowkey|ngl|tbh|idk|lol))+,/g;

/** Every way to read it. Whichever sounds worst counts. */
function readings(text: string): ReadonlySet<string> {
  const forms = [plain(text.replace(LINE_BREAKS, " ; ")), plain(text)];
  const all = [...forms, ...forms.map(withoutLeet)];
  return new Set([...all, ...all.map((form) => form.replace(FILLERS, ""))]);
}

const CLAUSE_BREAK = /[.!?;:,\n]| - |\b(?:but|however|though|although|yet)\b/;
/** One clause to a line. No pattern reaches from one line into the next. */
const inClauses = (text: string): string =>
  text.split(CLAUSE_BREAK).map((clause) => clause.trim()).filter(Boolean).join("\n");

const tokensOf = (text: string): string[] => text.match(/[^\W_]+(?:'[^\W_]+)*/g) ?? [];

function isNegated(before: string): boolean {
  const tokens = tokensOf(before);
  for (let at = tokens.length - 1; at >= Math.max(0, tokens.length - 3); at -= 1) {
    const [token, next, afterNext] = [tokens[at]!, tokens[at + 1], tokens[at + 2]];
    if (NEW_SUBJECT.has(token)) return false;
    if (!NEGATIONS.has(token)) continue;
    const isAffirming =
      (next !== undefined && AFFIRMING.has(next)) ||
      ((next === "gonna" || next === "even") && afterNext !== undefined && AFFIRMING.has(afterNext));
    if (!isAffirming) return true;
  }
  return false;
}

/** `$` is the end of a clause, also with a "lol" or "tonight" after it. */
function withClauseEnd(pattern: string): string {
  let isInClass = false;
  return pattern.replace(/\\.|[[\]$]/g, (part) => {
    if (part === "[") isInClass = true;
    else if (part === "]") isInClass = false;
    else if (part === "$" && !isInClass) return lexicon.clauseEnd;
    return part;
  });
}
/** Made when first needed: most are never needed. */
const compiled = new Map<string, RegExp>();
function patternOf(source: string): RegExp {
  const known = compiled.get(source);
  if (known) return known;
  const made = new RegExp(withClauseEnd(source), "gm");
  compiled.set(source, made);
  return made;
}

function counts(rule: Rule, text: string): boolean {
  return rule.patterns.some(([source, anchors]) => {
    if (anchors.length > 0 && !anchors.some((anchor) => text.includes(anchor))) return false;
    for (const { index } of text.matchAll(patternOf(source))) {
      const start = text.lastIndexOf("\n", index - 1) + 1;
      const end = text.indexOf("\n", index);
      const clause = text.slice(start, end < 0 ? undefined : end);
      if (rule.firstPerson && !tokensOf(clause).some((token) => FIRST_PERSON.has(token))) continue;
      if (rule.negatable && isNegated(text.slice(start, index))) continue;
      return true;
    }
    return false;
  });
}

export function screenText(text: string): Screening {
  const forms = [...readings(text)].map(inClauses).filter(Boolean);
  const found = RULES.filter((rule) => forms.some((form) => counts(rule, form)));
  return {
    categories: [...new Set(found.map(({ category }) => category))].sort(),
    level: found.reduce<CrisisLevel>(
      (worst, { level }) => (rankOf(level) > rankOf(worst) ? level : worst),
      "NONE",
    ),
    ruleIds: found.map(({ id }) => id).sort(),
  };
}
