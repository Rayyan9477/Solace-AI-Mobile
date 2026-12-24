/**
 * Search service.
 *
 * @description Searches everything the app can
 *   actually show: the bundled practice catalogue and the user's own journal
 *   entries. Pure and synchronous — the caller supplies the journal rows it has
 *   already read, so this module never touches the database and stays trivially
 *   testable.
 *
 *   Two rules are load-bearing here:
 *
 *   1. **An empty query returns nothing.** Not the whole catalogue — nothing.
 *      "Type to search" is a different state from "here is everything".
 *   2. **No result is invented.** Practices come from
 *      {@link PRACTICE_CATALOG}; journal results come from rows the user wrote.
 *      Articles are always empty because the app bundles no article content.
 *
 * @module shared/services/search
 */

import type {
  JournalResult,
  PracticeResult,
  SearchResults,
} from "../../../features/search/screens/SearchResultsScreen";
import { MOOD_LABELS } from "../../components/primitives";
import { PRACTICE_CATALOG, type CatalogPractice } from "../../content/catalog";
import type { JournalEntry } from "../../data/types";
import { rank, searchable, type Searchable } from "./match";

/** The corpora a search runs against. */
export interface SearchSources {
  /** Journal rows already loaded from the repository. */
  readonly journal: readonly JournalEntry[];
}

const PREVIEW_LENGTH = 90;

/**
 * Search bundled content and the user's journal.
 *
 * @param query - Raw text from the search field.
 * @param sources - Corpora to search. See {@link SearchSources}.
 * @returns Results grouped by category, best match first. Every array is empty
 *   when `query` is blank or matches nothing.
 */
export function searchContent(
  query: string,
  sources: SearchSources,
): SearchResults {
  const needle = query.trim();
  if (needle.length === 0) {
    return { practices: [], journal: [] };
  }

  const practices = best(PRACTICE_CATALOG, needle, ({ title, keywords, caption }) => [
    [title],
    keywords,
    [caption],
  ]);
  const journal = best(sources.journal, needle, ({ title = "", hashtags = [], body }) => [
    [title],
    hashtags,
    [body],
  ]);
  return { journal: journal.map(toJournalResult), practices: practices.map(toPracticeResult) };
}

const split = new WeakMap<object, Searchable[]>();

/** What matches, the closest first; equals keep the order they came in. */
function best<T extends object>(
  items: readonly T[],
  query: string,
  fields: (item: T) => readonly (readonly string[])[],
): T[] {
  return items
    .flatMap((item) => {
      const known = split.get(item) ?? fields(item).map(searchable);
      split.set(item, known);
      const score = rank(query, known);
      return score === null ? [] : [{ item, score }];
    })
    .sort((a, b) => a.score - b.score)
    .map(({ item }) => item);
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function toPracticeResult(practice: CatalogPractice): PracticeResult {
  return {
    id: practice.id,
    type: "practice",
    iconName: practice.iconName,
    hue: practice.hue,
    title: practice.title,
    caption: practice.caption,
  };
}

function toJournalResult(entry: JournalEntry): JournalResult {
  return {
    id: entry.id,
    type: "journal",
    date: formatEntryDate(entry.createdAt),
    // Blank rather than a stand-in: an entry logged without a mood has none.
    mood: entry.moodLevel ? (MOOD_LABELS[entry.moodLevel] ?? "") : "",
    title: entry.title?.trim() || firstLine(entry.body),
    preview: preview(entry.body),
  };
}

function formatEntryDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function firstLine(body: string): string {
  const line = body.split("\n", 1)[0]?.trim() ?? "";
  return line.length > 0 ? truncate(line, 48) : "Untitled entry";
}

function preview(body: string): string {
  return truncate(body.replace(/\s+/g, " ").trim(), PREVIEW_LENGTH);
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}
