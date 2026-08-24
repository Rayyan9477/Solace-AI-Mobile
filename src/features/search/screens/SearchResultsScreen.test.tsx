/**
 * SearchResultsScreen Tests — prototype v4.2 #36 reskin (Sprint 9).
 * ≥15 behavior-style tests covering search bar, count, filters, and section
 * rows.
 */

import { render, fireEvent } from "@testing-library/react-native";
import React from "react";

import {
  SearchResultsScreen,
  EMPTY_SEARCH_RESULTS,
} from "./SearchResultsScreen";

const makeProps = (overrides = {}) => ({
  onBack: jest.fn(),
  onClear: jest.fn(),
  onQueryChange: jest.fn(),
  onCategoryChange: jest.fn(),
  onResultPress: jest.fn(),
  ...overrides,
});

/**
 * A result set with nothing in it. Declared locally rather than imported so
 * the truthfulness tests below fail on the behaviour under test (a missing
 * empty state) instead of on a missing export.
 */
const EMPTY_RESULTS = {
  practices: [],
  journal: [],
  articles: [],
};

/**
 * A representative result set. This lives in the test — not in the screen —
 * precisely because it is fabricated: production code must never ship a
 * fallback like this. Counts are intentionally absent; the screen derives them.
 */
const SAMPLE_RESULTS = {
  practices: [
    {
      id: "practice-478",
      type: "practice" as const,
      iconName: "wind",
      hue: "sage" as const,
      title: "4-7-8 breathing",
      caption: "Calms anxiety in 4 min",
    },
    {
      id: "practice-body-scan",
      type: "practice" as const,
      iconName: "user-round",
      hue: "lavender" as const,
      title: "Body scan for anxious minds",
      caption: "10 min guided meditation",
    },
  ],
  journal: [
    {
      id: "journal-apr-3",
      type: "journal" as const,
      date: "Apr 3",
      mood: "Stressed",
      title: "Handling work anxiety",
      preview: "I’ve been feeling more on-edge than usual…",
    },
  ],
  articles: [
    {
      id: "article-triggers",
      type: "article" as const,
      iconName: "book-open",
      title: "Understanding your anxiety triggers",
      readMinutes: 6,
    },
  ],
};

/** Props for a screen showing `SAMPLE_RESULTS` against a real query. */
const searched = (overrides = {}) => ({
  ...makeProps(overrides),
  query: "anxiety",
  results: SAMPLE_RESULTS,
});

beforeEach(() => {
  jest.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Truthfulness contract (Phase 1, 2026-07-28)
//
// This screen defaulted to `query = "anxiety"` and `results =
// DEFAULT_SEARCH_RESULTS` — 24 invented hits including a journal entry
// "Handling work anxiety" dated "Apr 3" that no user ever wrote. Because
// `SearchStack` passed a query but never a result set, *every* search rendered
// those same 24 results: `/search/zzzzqqq` reported "24 RESULTS FOR "ZZZZQQQ"".
//
// Rule: a screen must never invent user data, and a result count must describe
// the results actually rendered.
// ---------------------------------------------------------------------------

describe("SearchResultsScreen — truthfulness with no results", () => {
  it("does not pre-fill the input with a query the user never typed", () => {
    const { getByTestId } = render(<SearchResultsScreen {...makeProps()} />);
    expect(getByTestId("search-input").props.value).toBe("");
  });

  it("renders an idle prompt rather than results before anything is searched", () => {
    // BracketLabel uppercases its children, so matching the raw casing of
    // "24 results" is a false pass — match case-insensitively.
    const { getByTestId, queryByText, queryByTestId } = render(
      <SearchResultsScreen {...makeProps()} />,
    );
    expect(getByTestId("search-idle-state")).toBeTruthy();
    expect(queryByText(/24 results/i)).toBeNull();
    expect(queryByTestId("results-count")).toBeNull();
  });

  it("renders no fabricated journal, practice or article rows", () => {
    const { queryByText, queryByTestId } = render(
      <SearchResultsScreen {...makeProps()} />,
    );
    expect(queryByText("Handling work anxiety")).toBeNull();
    expect(queryByText("4-7-8 breathing")).toBeNull();
    expect(queryByText("Understanding your anxiety triggers")).toBeNull();
    expect(queryByTestId("journal-section")).toBeNull();
    expect(queryByTestId("practices-section")).toBeNull();
    expect(queryByTestId("articles-section")).toBeNull();
  });

  it("reports zero results for a query that matches nothing", () => {
    const { getByTestId, queryByText } = render(
      <SearchResultsScreen
        {...makeProps()}
        query="zzzzqqq"
        results={EMPTY_RESULTS}
      />,
    );
    expect(getByTestId("search-empty-state")).toBeTruthy();
    expect(queryByText(/0 results for "zzzzqqq"/i)).toBeTruthy();
    expect(queryByText(/24 results/i)).toBeNull();
  });

  it("counts only the results it actually renders", () => {
    const { getByText } = render(
      <SearchResultsScreen
        {...makeProps()}
        query="breath"
        results={{
          ...EMPTY_RESULTS,
          practices: [
            {
              id: "breath-478",
              type: "practice",
              iconName: "wind",
              hue: "sage",
              title: "4-7-8 breath",
              caption: "4 min",
            },
          ],
        }}
      />,
    );
    expect(getByText(/1 result for "breath"/i)).toBeTruthy();
  });
});

describe("SearchResultsScreen", () => {
  // 1. Root container
  it("renders the screen container", () => {
    const { getByTestId } = render(<SearchResultsScreen {...searched()} />);
    expect(getByTestId("search-results-screen")).toBeTruthy();
  });

  // 2. Supplied query in input
  it("renders the supplied query in the input", () => {
    const { getByTestId } = render(<SearchResultsScreen {...searched()} />);
    expect(getByTestId("search-input").props.value).toBe("anxiety");
  });

  // 3. Custom query
  it("respects a custom query prop", () => {
    const { getByTestId } = render(
      <SearchResultsScreen {...searched()} query="sleep" />,
    );
    expect(getByTestId("search-input").props.value).toBe("sleep");
  });

  // 4. Back press
  it("calls onBack when back pressed", () => {
    const onBack = jest.fn();
    const { getByTestId } = render(
      <SearchResultsScreen {...searched({ onBack })} />,
    );
    fireEvent.press(getByTestId("back-button"));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  // 5. Clear press
  it("calls onClear when clear pressed", () => {
    const onClear = jest.fn();
    const { getByTestId } = render(
      <SearchResultsScreen {...searched({ onClear })} />,
    );
    fireEvent.press(getByTestId("clear-button"));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  // 6. onQueryChange fires
  it("calls onQueryChange when typing in input", () => {
    const onQueryChange = jest.fn();
    const { getByTestId } = render(
      <SearchResultsScreen {...searched({ onQueryChange })} />,
    );
    fireEvent.changeText(getByTestId("search-input"), "stress");
    expect(onQueryChange).toHaveBeenCalledWith("stress");
  });

  // 7. Result count line — derived from the rows, not supplied
  it("renders the bracket result-count line", () => {
    const { getByText } = render(<SearchResultsScreen {...searched()} />);
    expect(getByText(/4 RESULTS FOR "ANXIETY"/)).toBeTruthy();
  });

  // 8. Result count is announced live
  it("result count line is a polite live region", () => {
    const { getByTestId } = render(<SearchResultsScreen {...searched()} />);
    expect(getByTestId("results-count").props.accessibilityLiveRegion).toBe(
      "polite",
    );
  });

  // 9. Category pills render
  it("renders the category pills tablist", () => {
    const { getByTestId } = render(<SearchResultsScreen {...searched()} />);
    expect(getByTestId("category-pills")).toBeTruthy();
  });

  // 10. Each category pill renders
  it("renders all 4 category labels", () => {
    const { getAllByText, queryByText } = render(
      <SearchResultsScreen {...searched()} />,
    );
    expect(getAllByText(/All/).length).toBeGreaterThan(0);
    expect(getAllByText(/Journal/).length).toBeGreaterThan(0);
    expect(getAllByText(/Practices/).length).toBeGreaterThan(0);
    expect(getAllByText(/Articles/).length).toBeGreaterThan(0);
    // "Chats" was removed — the screen has no chat-result renderer.
    expect(queryByText(/Chats/)).toBeNull();
  });

  // 10b. Category filter actually filters
  it("shows only the selected category's section", () => {
    const { getByTestId, queryByTestId } = render(
      <SearchResultsScreen {...searched()} selectedCategory="journal" />,
    );
    expect(getByTestId("journal-section")).toBeTruthy();
    expect(queryByTestId("practices-section")).toBeNull();
    expect(queryByTestId("articles-section")).toBeNull();
  });

  // 11. Category change fires callback
  it("calls onCategoryChange when a pill pressed", () => {
    const onCategoryChange = jest.fn();
    const { getAllByText } = render(
      <SearchResultsScreen {...searched({ onCategoryChange })} />,
    );
    // First "Practices" is the pill, second is the section heading. Press pill.
    fireEvent.press(getAllByText(/Practices/)[0]);
    expect(onCategoryChange).toHaveBeenCalledWith("practices");
  });

  // 12. Three sections render
  it("renders Practices, Journal, and Articles sections", () => {
    const { getByTestId } = render(<SearchResultsScreen {...searched()} />);
    expect(getByTestId("practices-section")).toBeTruthy();
    expect(getByTestId("journal-section")).toBeTruthy();
    expect(getByTestId("articles-section")).toBeTruthy();
  });

  // 13. Practice rows render
  it("renders both default practice result rows", () => {
    const { getByTestId } = render(<SearchResultsScreen {...searched()} />);
    expect(getByTestId("result-row-practice-478")).toBeTruthy();
    expect(getByTestId("result-row-practice-body-scan")).toBeTruthy();
  });

  // 14. Practice result press
  it("calls onResultPress with id and 'practice' when a practice row pressed", () => {
    const onResultPress = jest.fn();
    const { getByTestId } = render(
      <SearchResultsScreen {...searched({ onResultPress })} />,
    );
    fireEvent.press(getByTestId("result-row-practice-478"));
    expect(onResultPress).toHaveBeenCalledWith("practice-478", "practice");
  });

  // 15. Journal row press
  it("calls onResultPress with 'journal' type when journal row pressed", () => {
    const onResultPress = jest.fn();
    const { getByTestId } = render(
      <SearchResultsScreen {...searched({ onResultPress })} />,
    );
    fireEvent.press(getByTestId("result-row-journal-apr-3"));
    expect(onResultPress).toHaveBeenCalledWith("journal-apr-3", "journal");
  });

  // 16. Article row press
  it("calls onResultPress with 'article' type when article row pressed", () => {
    const onResultPress = jest.fn();
    const { getByTestId } = render(
      <SearchResultsScreen {...searched({ onResultPress })} />,
    );
    fireEvent.press(getByTestId("result-row-article-triggers"));
    expect(onResultPress).toHaveBeenCalledWith("article-triggers", "article");
  });

  // 17. All-N section links render
  it("renders the All-N link buttons for each section", () => {
    const { getByTestId } = render(<SearchResultsScreen {...searched()} />);
    expect(getByTestId("practices-all-link")).toBeTruthy();
    expect(getByTestId("journal-all-link")).toBeTruthy();
    expect(getByTestId("articles-all-link")).toBeTruthy();
  });

  // 18. All-N link redirects to category
  it("All-N link routes to its category via onCategoryChange", () => {
    const onCategoryChange = jest.fn();
    const { getByTestId } = render(
      <SearchResultsScreen {...searched({ onCategoryChange })} />,
    );
    fireEvent.press(getByTestId("practices-all-link"));
    expect(onCategoryChange).toHaveBeenCalledWith("practices");
  });

  // 19. Journal mood + article read-time render
  it("renders journal mood and article read-time", () => {
    const { getByText } = render(<SearchResultsScreen {...searched()} />);
    expect(getByText("Stressed")).toBeTruthy();
    expect(getByText(/6 min read/)).toBeTruthy();
  });

  // 20. Touch target — back
  it("back button meets 44pt minimum touch target", () => {
    const { getByTestId } = render(<SearchResultsScreen {...searched()} />);
    const { StyleSheet } = require("react-native");
    const flat = StyleSheet.flatten(getByTestId("back-button").props.style);
    expect(flat.height).toBeGreaterThanOrEqual(44);
    expect(flat.width).toBeGreaterThanOrEqual(44);
  });

  // 21. The only result set the module ships is an empty one
  it("EMPTY_SEARCH_RESULTS carries no rows", () => {
    expect(EMPTY_SEARCH_RESULTS.practices).toHaveLength(0);
    expect(EMPTY_SEARCH_RESULTS.journal).toHaveLength(0);
    expect(EMPTY_SEARCH_RESULTS.articles).toHaveLength(0);
  });

  // 22. Branding — no Freud
  it("does not contain any Freud branding", () => {
    const { queryByText } = render(<SearchResultsScreen {...searched()} />);
    expect(queryByText(/freud/i)).toBeNull();
  });
});
