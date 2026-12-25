/** Search: the field first, a few things to try, and results as cards. */
import React, { useMemo, useState } from "react";
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { styles } from "./SearchResultsScreen.styles";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { NO_OUTLINE } from "@/shared/components/molecules/forms/GlassInput";
import { FilterPills } from "@/shared/components/molecules/navigation/FilterPills";
import { Chip, GlassCard, IconTile, type IconTileHue } from "@/shared/components/primitives";
import { useHasTwoColumns } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { useTheme } from "@/shared/theme/useTheme";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type SearchCategory = "all" | "journal" | "practices";

export type SearchResultType = "practice" | "journal";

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

export type SearchResult = PracticeResult | JournalResult;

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
}

/** An empty result set. Shared so callers never hand-roll a partial literal. */
export const EMPTY_SEARCH_RESULTS: SearchResults = {
  practices: [],
  journal: [],
};

export interface SearchResultsScreenProps {
  /** Set when the words look like someone needs a person, not an entry. */
  onCrisisSupport?: () => void;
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

/** Words that each find something the app has. */
const SUGGESTIONS = ["Breathing", "Sleep", "Rain", "Stress"];

interface ResultCardProps {
  testID: string;
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
}

function ResultCard({ testID, onPress, accessibilityLabel, children }: ResultCardProps): React.ReactElement {
  const twoColumns = useHasTwoColumns();
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      activeOpacity={0.85}
      style={[styles.cardWrap, twoColumns && styles.half]}
    >
      <GlassCard style={styles.card}>{children}</GlassCard>
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SearchResultsScreen({
  onCrisisSupport,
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
  const [isFocused, setIsFocused] = useState(false);

  // Counts are derived, never supplied — see the note on `SearchResults`.
  const counts = useMemo(
    () => ({
      practices: results.practices.length,
      journal: results.journal.length,
      all:
        results.practices.length + results.journal.length,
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
    ],
    [counts],
  );

  const showsCategory = (category: Exclude<SearchCategory, "all">): boolean =>
    selectedCategory === "all" || selectedCategory === category;

  const { fontFamily } = typography;
  const heading = [styles.heading, { color: palette.warm[50], fontFamily: fontFamily.display }];
  const title = [styles.title, { color: palette.warm[50], fontFamily: fontFamily.sansSemibold }];
  const soft = [styles.soft, { color: palette.warm[200], fontFamily: fontFamily.sans }];

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style as ViewStyle | undefined}
      wide
    >
      <PageHeader title="Search" onBack={onBack} />
      <View style={styles.searchRow}>
        <View
          testID="search-input-wrap"
          style={[
            styles.searchField,
            { backgroundColor: palette.midnight[700], borderColor: isFocused ? palette.aurora[300] : palette.midnight[600] },
          ]}
        >
          <AppIcon name="search" size={20} color={palette.aurora[300]} />
          <TextInput
            testID="search-input"
            value={query}
            onChangeText={(text) => onQueryChange?.(text)}
            autoFocus
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder="Your journal and practices"
            placeholderTextColor={palette.warm[500]}
            accessibilityLabel="Search your journal and practices"
            style={[styles.searchInput, NO_OUTLINE, { color: palette.warm[50], fontFamily: fontFamily.sans }]}
            returnKeyType="search"
          />
          {query ? (
            <TouchableOpacity
              testID="clear-button"
              onPress={() => onClear?.()}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.clearButton}
            >
              <AppIcon name="x" size={18} color={palette.warm[200]} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {onCrisisSupport ? (
          <TouchableOpacity
            testID="search-crisis-link"
            onPress={onCrisisSupport}
            accessibilityRole="button"
            style={[styles.crisisLink, { borderColor: palette.peach[300] }]}
          >
            <AppIcon name="phone" size={18} color={palette.peach[300]} />
            <Text style={title}>Talk to someone now</Text>
          </TouchableOpacity>
        ) : null}

        {!hasQuery ? (
          <View testID="search-idle-state" style={styles.stateBlock}>
            <Text accessibilityRole="header" style={heading}>
              Try one of these
            </Text>
            <View style={styles.suggestions}>
              {SUGGESTIONS.map((word) => (
                <Chip
                  key={word}
                  testID={`suggestion-${word.toLowerCase()}`}
                  label={word}
                  onPress={() => onQueryChange?.(word)}
                />
              ))}
            </View>
            <Text style={soft}>Or type a word you wrote in your journal.</Text>
          </View>
        ) : (
          <View testID="results-count" accessibilityLiveRegion="polite">
            <Text style={soft}>
              {`${counts.all} ${counts.all === 1 ? "result" : "results"} for "${query}"`}
            </Text>
          </View>
        )}

        {hasQuery && !hasResults ? (
          <View testID="search-empty-state" style={styles.stateBlock}>
            <Text accessibilityRole="header" style={heading}>
              Nothing found
            </Text>
            <Text style={soft}>Try a different word, or a shorter one.</Text>
          </View>
        ) : null}

        {hasResults ? (
          <FilterPills
            testID="category-pills"
            pills={filterPills}
            activeId={selectedCategory}
            onChange={(id) => onCategoryChange?.(id as SearchCategory)}
          />
        ) : null}

        {showsCategory("practices") && results.practices.length > 0 ? (
          <View testID="practices-section" style={styles.section}>
            <Text accessibilityRole="header" style={heading}>
              Practices
            </Text>
            <View style={styles.list}>
              {results.practices.map((p) => (
                <ResultCard
                  key={p.id}
                  testID={`result-row-${p.id}`}
                  accessibilityLabel={`${p.title}. ${p.caption}.`}
                  onPress={() => onResultPress?.(p.id, "practice")}
                >
                  <View style={styles.row}>
                    <IconTile iconName={p.iconName} hue={p.hue} size={44} iconSize={20} />
                    <View style={styles.words}>
                      <Text style={title}>{p.title}</Text>
                      <Text style={soft}>{p.caption}</Text>
                    </View>
                    <AppIcon name="chevron-right" size={18} color={palette.warm[200]} />
                  </View>
                </ResultCard>
              ))}
            </View>
          </View>
        ) : null}

        {showsCategory("journal") && results.journal.length > 0 ? (
          <View testID="journal-section" style={styles.section}>
            <Text accessibilityRole="header" style={heading}>
              Journal
            </Text>
            <View style={styles.list}>
              {results.journal.map((j) => (
                <ResultCard
                  key={j.id}
                  testID={`result-row-${j.id}`}
                  accessibilityLabel={`Journal entry from ${j.date}${j.mood ? `, mood ${j.mood}` : ""}: ${j.title}`}
                  onPress={() => onResultPress?.(j.id, "journal")}
                >
                  <View style={styles.entry}>
                    <View style={styles.meta}>
                      <Text style={[styles.soft, { color: palette.warm[400], fontFamily: fontFamily.sans }]}>
                        {j.date}
                      </Text>
                      {j.mood ? (
                        <Text style={[styles.soft, { color: palette.lavender[300], fontFamily: fontFamily.sansMedium }]}>
                          {j.mood}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={title} numberOfLines={2}>
                      {j.title}
                    </Text>
                    <Text style={soft} numberOfLines={2}>
                      {j.preview}
                    </Text>
                  </View>
                </ResultCard>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

export default SearchResultsScreen;
