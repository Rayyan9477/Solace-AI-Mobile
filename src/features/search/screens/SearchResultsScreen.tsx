/**
 * SearchResultsScreen — prototype v4.2 #36 reskin (Sprint 9).
 *
 * Cosmic search surface. Top row: back IconButton + glass-strong rounded search
 * input with aurora search icon and X clear. Bracket "N results for "{query}""
 * with `accessibilityLiveRegion="polite"`. Horizontal FilterPills (All /
 * Journal / Practices / Articles) with counts. Then three category sections
 * each with bracket label + "All N" link aurora and glass result rows.
 *
 * Maps to `prototypes/screens/36-search.js`.
 *
 * Phase 1 (truthfulness): the "Chats" pill was removed. This screen has no
 * chat-result renderer, so the pill could only ever report a count it could not
 * show. Chat search is Phase 2 work, alongside the chat-result row.
 */

import React, { useMemo } from "react";
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { sectionStyles, styles } from "./SearchResultsScreen.styles";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { FilterPills } from "@/shared/components/molecules/navigation/FilterPills";
import {
  BracketLabel,
  GlassCard,
  IconTile,
  type IconTileHue,
} from "@/shared/components/primitives";
import { useTheme } from "@/shared/theme/useTheme";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type SearchCategory = "all" | "journal" | "practices" | "articles";

export type SearchResultType = "practice" | "journal" | "article";

export interface PracticeResult {
  id: string;
  type: "practice";
  iconName: string;
  hue: IconTileHue;
  title: string;
  caption: string;
}

export interface JournalResult {
  id: string;
  type: "journal";
  date: string;
  mood: string;
  title: string;
  preview: string;
}

export interface ArticleResult {
  id: string;
  type: "article";
  iconName: string;
  title: string;
  readMinutes: number;
}

export type SearchResult = PracticeResult | JournalResult | ArticleResult;

/**
 * A search result set.
 *
 * Truthfulness contract (Phase 1): this type deliberately carries **no**
 * `totalCount` or `categoryCounts`. Both are derived from the arrays below, so
 * it is structurally impossible to hand this screen a count that disagrees with
 * the rows it renders — which is exactly the bug this replaced.
 */
export interface SearchResults {
  practices: PracticeResult[];
  journal: JournalResult[];
  articles: ArticleResult[];
}

/** An empty result set. Shared so callers never hand-roll a partial literal. */
export const EMPTY_SEARCH_RESULTS: SearchResults = {
  practices: [],
  journal: [],
  articles: [],
};

export interface SearchResultsScreenProps {
  /** The live query. Empty string means nothing has been searched yet. */
  query?: string;
  /** Results for `query`. Absent is treated the same as empty. */
  results?: SearchResults;
  selectedCategory?: SearchCategory;
  onBack: () => void;
  onClear?: () => void;
  onQueryChange?: (_q: string) => void;
  onCategoryChange?: (_c: SearchCategory) => void;
  onResultPress?: (_id: string, _type: SearchResultType) => void;
  /** @deprecated legacy stack — ignored. */
  onFilterPress?: () => void;
  /** @deprecated legacy stack — ignored. */
  onSortPress?: () => void;
  /** @deprecated legacy stack — ignored. */
  onCategorySelect?: (_id: string) => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

interface SectionHeaderProps {
  title: string;
  link: string;
  testID: string;
  onPress?: () => void;
}

function SectionHeader({
  title,
  link,
  testID,
  onPress,
}: SectionHeaderProps): React.ReactElement {
  const { palette, typography } = useTheme();

  return (
    <View style={sectionStyles.header}>
      <BracketLabel variant="muted">{title}</BracketLabel>
      <TouchableOpacity
        testID={testID}
        onPress={onPress}
        accessibilityRole="link"
        accessibilityLabel={`${link} ${title}`}
        hitSlop={{ bottom: 8, left: 8, right: 8, top: 8 }}
        style={sectionStyles.link}
      >
        <Text
          style={[
            sectionStyles.linkText,
            {
              color: palette.aurora[300],
              fontFamily: typography.fontFamily.sansMedium,
            },
          ]}
        >
          {link}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

interface ResultRowBaseProps {
  testID: string;
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
}

function ResultRow({
  testID,
  onPress,
  accessibilityLabel,
  children,
}: ResultRowBaseProps): React.ReactElement {
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      activeOpacity={0.85}
      style={sectionStyles.rowTouchable}
    >
      <GlassCard radius={20} style={sectionStyles.rowCard}>
        {children}
      </GlassCard>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SearchResultsScreen({
  query = "",
  results = EMPTY_SEARCH_RESULTS,
  selectedCategory = "all",
  onBack,
  onClear,
  onQueryChange,
  onCategoryChange,
  onResultPress,
  testID = "search-results-screen",
  style,
}: SearchResultsScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();

  // Counts are derived, never supplied — see the note on `SearchResults`.
  const counts = useMemo(
    () => ({
      practices: results.practices.length,
      journal: results.journal.length,
      articles: results.articles.length,
      all:
        results.practices.length +
        results.journal.length +
        results.articles.length,
    }),
    [results],
  );

  const hasQuery = query.trim().length > 0;
  const hasResults = counts.all > 0;

  const filterPills = useMemo(
    () => [
      { id: "all", label: "All", count: counts.all },
      { id: "journal", label: "Journal", count: counts.journal },
      { id: "practices", label: "Practices", count: counts.practices },
      { id: "articles", label: "Articles", count: counts.articles },
    ],
    [counts],
  );

  const showsCategory = (category: Exclude<SearchCategory, "all">): boolean =>
    selectedCategory === "all" || selectedCategory === category;

  const handleCategoryChange = (id: string): void => {
    onCategoryChange?.(id as SearchCategory);
  };

  const handleResultPress = (id: string, type: SearchResultType): void => {
    onResultPress?.(id, type);
  };

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style as ViewStyle | undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search bar row */}
        <View style={styles.searchRow}>
          <TouchableOpacity
            testID="back-button"
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={{ bottom: 8, left: 8, right: 8, top: 8 }}
            style={[
              styles.iconButton,
              {
                backgroundColor: palette.midnight[800],
                borderColor: palette.midnight[600],
              },
            ]}
          >
            <AppIcon name="arrow-left" size={16} color={palette.warm[400]} />
          </TouchableOpacity>

          <View
            testID="search-input-wrap"
            style={[
              styles.searchField,
              {
                backgroundColor: palette.midnight[700],
                borderColor: palette.aurora[300],
              },
            ]}
          >
            <AppIcon name="search" size={16} color={palette.aurora[300]} />
            <TextInput
              testID="search-input"
              value={query}
              onChangeText={(text) => onQueryChange?.(text)}
              placeholder="Search everything…"
              placeholderTextColor={palette.warm[500]}
              accessibilityLabel="Search everything"
              style={[
                styles.searchInput,
                {
                  color: palette.warm[50],
                  fontFamily: typography.fontFamily.sans,
                },
              ]}
              returnKeyType="search"
            />
            <TouchableOpacity
              testID="clear-button"
              onPress={() => onClear?.()}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={{ bottom: 8, left: 8, right: 8, top: 8 }}
              style={[
                styles.clearButton,
                { backgroundColor: palette.opacity.white08 },
              ]}
            >
              <AppIcon name="x" size={12} color={palette.warm[400]} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Result count line — only once a query exists to count against */}
        {hasQuery ? (
          <View
            testID="results-count"
            accessibilityLiveRegion="polite"
            style={styles.countLine}
          >
            <BracketLabel variant="muted">
              {`${counts.all} ${counts.all === 1 ? "result" : "results"} for "${query}"`}
            </BracketLabel>
          </View>
        ) : null}

        {/* Category tabs */}
        <View style={styles.filterRow}>
          <FilterPills
            testID="category-pills"
            pills={filterPills}
            activeId={selectedCategory}
            onChange={handleCategoryChange}
          />
        </View>

        {/* Nothing searched yet */}
        {!hasQuery ? (
          <View testID="search-idle-state" style={styles.stateBlock}>
            <BracketLabel variant="muted">Search</BracketLabel>
            <Text
              accessibilityRole="header"
              style={[
                styles.stateHeadline,
                {
                  color: palette.warm[50],
                  fontFamily: typography.fontFamily.displayItalic,
                },
              ]}
            >
              What are you looking for?
            </Text>
            <Text
              style={[
                styles.stateBody,
                {
                  color: palette.warm[400],
                  fontFamily: typography.fontFamily.sans,
                },
              ]}
            >
              Search your journal entries, practices and articles.
            </Text>
          </View>
        ) : null}

        {/* Searched, found nothing */}
        {hasQuery && !hasResults ? (
          <View testID="search-empty-state" style={styles.stateBlock}>
            <BracketLabel variant="muted">No matches</BracketLabel>
            <Text
              accessibilityRole="header"
              style={[
                styles.stateHeadline,
                {
                  color: palette.warm[50],
                  fontFamily: typography.fontFamily.displayItalic,
                },
              ]}
            >
              Nothing found
            </Text>
            <Text
              style={[
                styles.stateBody,
                {
                  color: palette.warm[400],
                  fontFamily: typography.fontFamily.sans,
                },
              ]}
            >
              {`No journal entries, practices or articles match "${query}". Try a different word.`}
            </Text>
          </View>
        ) : null}

        {/* Practices section */}
        {showsCategory("practices") && results.practices.length > 0 ? (
          <View testID="practices-section" style={styles.section}>
            <SectionHeader
              title="Practices"
              link={`All ${counts.practices}`}
              testID="practices-all-link"
              onPress={() => handleCategoryChange("practices")}
            />
            <View style={styles.list}>
              {results.practices.map((p) => (
                <ResultRow
                  key={p.id}
                  testID={`result-row-${p.id}`}
                  accessibilityLabel={`${p.title}. ${p.caption}.`}
                  onPress={() => handleResultPress(p.id, "practice")}
                >
                  <View style={sectionStyles.rowInner}>
                    <IconTile
                      iconName={p.iconName}
                      hue={p.hue}
                      size={36}
                      iconSize={16}
                      style={sectionStyles.rowIcon}
                    />
                    <View style={sectionStyles.rowBody}>
                      <Text
                        style={[
                          sectionStyles.rowTitle,
                          {
                            color: palette.warm[50],
                            fontFamily: typography.fontFamily.sansMedium,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {p.title}
                      </Text>
                      <Text
                        style={[
                          sectionStyles.rowCaption,
                          { color: palette.warm[500] },
                        ]}
                        numberOfLines={1}
                      >
                        {p.caption}
                      </Text>
                    </View>
                    <AppIcon
                      name="chevron-right"
                      size={14}
                      color={palette.warm[500]}
                    />
                  </View>
                </ResultRow>
              ))}
            </View>
          </View>
        ) : null}

        {/* Journal section */}
        {showsCategory("journal") && results.journal.length > 0 ? (
          <View testID="journal-section" style={styles.section}>
            <SectionHeader
              title="Journal"
              link={`All ${counts.journal}`}
              testID="journal-all-link"
              onPress={() => handleCategoryChange("journal")}
            />
            <View style={styles.list}>
              {results.journal.map((j) => (
                <ResultRow
                  key={j.id}
                  testID={`result-row-${j.id}`}
                  accessibilityLabel={`Journal entry from ${j.date}, mood ${j.mood}: ${j.title}`}
                  onPress={() => handleResultPress(j.id, "journal")}
                >
                  <View style={sectionStyles.journalInner}>
                    <View
                      style={[
                        sectionStyles.accentBar,
                        { backgroundColor: palette.lavender[300] },
                      ]}
                      accessibilityElementsHidden aria-hidden
                      importantForAccessibility="no-hide-descendants"
                    />
                    <View style={sectionStyles.journalBody}>
                      <View style={sectionStyles.journalHeader}>
                        <BracketLabel variant="muted">{j.date}</BracketLabel>
                        <Text
                          style={[
                            sectionStyles.journalDot,
                            { color: palette.warm[500] },
                          ]}
                        >
                          ·
                        </Text>
                        <Text
                          style={[
                            sectionStyles.journalMood,
                            {
                              color: palette.lavender[300],
                              fontFamily: typography.fontFamily.sansMedium,
                            },
                          ]}
                        >
                          {j.mood}
                        </Text>
                      </View>
                      <Text
                        style={[
                          sectionStyles.rowTitle,
                          {
                            color: palette.warm[50],
                            fontFamily: typography.fontFamily.sansMedium,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {j.title}
                      </Text>
                      <Text
                        style={[
                          sectionStyles.rowCaption,
                          { color: palette.warm[500] },
                        ]}
                        numberOfLines={1}
                      >
                        {j.preview}
                      </Text>
                    </View>
                  </View>
                </ResultRow>
              ))}
            </View>
          </View>
        ) : null}

        {/* Articles section */}
        {showsCategory("articles") && results.articles.length > 0 ? (
          <View testID="articles-section" style={styles.section}>
            <SectionHeader
              title="Articles"
              link={`All ${counts.articles}`}
              testID="articles-all-link"
              onPress={() => handleCategoryChange("articles")}
            />
            <View style={styles.list}>
              {results.articles.map((a) => (
                <ResultRow
                  key={a.id}
                  testID={`result-row-${a.id}`}
                  accessibilityLabel={`${a.title}, ${a.readMinutes} minute read.`}
                  onPress={() => handleResultPress(a.id, "article")}
                >
                  <View style={sectionStyles.rowInner}>
                    <IconTile
                      iconName={a.iconName}
                      hue="peach"
                      size={36}
                      iconSize={16}
                      style={sectionStyles.rowIcon}
                    />
                    <View style={sectionStyles.rowBody}>
                      <Text
                        style={[
                          sectionStyles.rowTitle,
                          {
                            color: palette.warm[50],
                            fontFamily: typography.fontFamily.sansMedium,
                          },
                        ]}
                        numberOfLines={2}
                      >
                        {a.title}
                      </Text>
                      <Text
                        style={[
                          sectionStyles.rowCaption,
                          {
                            color: palette.warm[500],
                            fontFamily: typography.fontFamily.mono,
                          },
                        ]}
                      >
                        {`${a.readMinutes} min read`}
                      </Text>
                    </View>
                  </View>
                </ResultRow>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

export default SearchResultsScreen;
