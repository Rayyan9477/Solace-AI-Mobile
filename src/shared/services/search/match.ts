/**
 * Does a text have the words someone typed? A word counts when it is the same,
 * when it begins that way, or, for longer words, when one typing error apart.
 * Letters in the middle of a word never count: "entry" is not in "concentration".
 */
const EXACT = 0;
const START = 1;
const TYPO = 2;

/** Shorter words turn into other words with one letter changed. */
const TYPO_FROM = 4;
/** From here on a mistyped beginning counts too, while the word is being typed. */
const TYPO_START_FROM = 5;

const WORD = /[\p{L}\p{N}]+/gu;
/** Writing with spaces between words. Chinese and Japanese are searched anywhere. */
const SPACED = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{N}]/u;

export const wordsOf = (text: string): string[] => text.toLowerCase().match(WORD) ?? [];

/** One letter wrong, missing, extra, or swapped with its neighbor. */
function isOneSlip(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const rest = (x: number, y: number): boolean => a.slice(x) === b.slice(y);
  return (
    rest(i + 1, i + 1) ||
    rest(i + 1, i) ||
    rest(i, i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(i + 2, i + 2))
  );
}

function rankWord(typed: string, word: string): number | null {
  if (word === typed) return EXACT;
  if (word.startsWith(typed)) return START;
  // People seldom get the first letter wrong, and it keeps "rain" from "pain".
  if (typed.length < TYPO_FROM || word[0] !== typed[0]) return null;
  if (isOneSlip(typed, word)) return TYPO;
  if (typed.length < TYPO_START_FROM) return null;
  const starts = [-1, 0, 1].map((more) => word.slice(0, typed.length + more));
  return starts.some((start) => isOneSlip(typed, start)) ? TYPO : null;
}

/** A text split once, so that each key press does not split every entry again. */
export interface Searchable {
  readonly text: string;
  readonly words: readonly string[];
}

export const searchable = (texts: readonly string[]): Searchable => {
  const text = texts.join("\n").toLowerCase();
  return { text, words: wordsOf(text) };
};

/**
 * How well the fields, most important first, have every typed word: smaller is
 * better, null is no match.
 */
export function rank(query: string, fields: readonly Searchable[]): number | null {
  const typed = wordsOf(query);
  // One letter would find nearly everything.
  if (typed.join("").length < 2 && SPACED.test(query)) return null;
  if (typed.length === 0) return null;
  let total = 0;
  for (const part of typed) {
    let best: number | null = null;
    fields.forEach((field, place) => {
      const found = SPACED.test(part)
        ? field.words.reduce<number | null>((least, word) => {
            const next = rankWord(part, word);
            return next === null || (least !== null && least <= next) ? least : next;
          }, null)
        : field.text.includes(part)
          ? START
          : null;
      if (found === null) return;
      const score = found * 10 + place;
      if (best === null || score < best) best = score;
    });
    if (best === null) return null;
    total += best;
  }
  return total;
}
