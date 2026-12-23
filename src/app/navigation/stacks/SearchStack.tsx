/**
 * Search Stack Navigator (Sprint 9 Wave 2).
 *
 * Single-screen stack — internal state drives the query and category filter.
 * Mounted as a root-level modal (`SearchModal`) reachable via the search
 * IconButton in any tab header, and via the `solace://search/:query` deep link.
 *
 * Phase 1 (2026-07-28): this adapter used to forward `route.params.query` and
 * nothing else. `SearchResultsScreen` therefore fell back to 24 invented hits,
 * so every query returned the same fabricated results — `/search/zzzzqqq`
 * reported "24 RESULTS FOR "ZZZZQQQ"". It now owns the query, reads the user's
 * journal from the repository, and runs a real index over that plus the bundled
 * practice catalogue. See `shared/services/search/searchService`.
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";

import {
  SearchResultsScreen,
  type SearchCategory,
  type SearchResultType,
} from "../../../features/search/screens/SearchResultsScreen";
import { ScreenSkeleton } from "../../../shared/components/primitives/ScreenSkeleton";
import type { JournalEntry } from "../../../shared/data/types";
import { searchContent } from "../../../shared/services/search/searchService";
import type { SearchStackParamList } from "../../../shared/types/navigation";
import { practiceRoute } from "../practiceRoute";
import { useStoredData } from "../useStoredData";

const Stack = createNativeStackNavigator<SearchStackParamList>();

/**
 * How many journal rows are searchable. The index is rebuilt in memory on every
 * keystroke, so this bounds the work; it is far above any realistic local
 * journal, and the cap is logged here rather than hidden.
 */
const JOURNAL_SEARCH_LIMIT = 500;

function SearchResultsRoute({ navigation, route }: any): React.ReactElement {
  const [query, setQuery] = React.useState<string>(route.params?.query ?? "");
  const [category, setCategory] = React.useState<SearchCategory>("all");
  const entries = useStoredData<readonly JournalEntry[]>(({ journal }) =>
    journal.list({ limit: JOURNAL_SEARCH_LIMIT }),
  );

  const results = React.useMemo(
    () => searchContent(query, { journal: entries ?? [] }),
    [query, entries],
  );

  const handleResultPress = (id: string, type: SearchResultType): void => {
    if (type === "journal") {
      navigation.navigate("MainFlow", {
        screen: "JournalTab",
        params: { screen: "JournalEntryDetail", params: { entryId: id } },
      });
      return;
    }

    navigation.navigate("MindfulModal", practiceRoute(id));
  };

  if (!entries) {
    return <ScreenSkeleton testID="search-skeleton" />;
  }

  return (
    <SearchResultsScreen
      query={query}
      results={results}
      selectedCategory={category}
      onBack={() => navigation.goBack()}
      onClear={() => setQuery("")}
      onQueryChange={setQuery}
      onCategoryChange={setCategory}
      onResultPress={handleResultPress}
    />
  );
}

export function SearchStack(): React.ReactElement {
  return (
    <Stack.Navigator
      initialRouteName="SearchResults"
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="SearchResults" component={SearchResultsRoute} />
    </Stack.Navigator>
  );
}
