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
import { detectCrisisSignals } from "../../../features/chat/services/crisisClassifier";
import { useCrisisCheck } from "../useCrisisCheck";
import { ScreenSkeleton } from "../ScreenSkeleton";
import type { JournalEntry } from "../../../shared/data/types";
import { searchContent } from "../../../shared/services/search/searchService";
import type { SearchStackParamList } from "../../../shared/types/navigation";
import { practiceRoute } from "../practiceRoute";
import { useStoredData } from "../useStoredData";

const Stack = createNativeStackNavigator<SearchStackParamList>();

/** Someone may be looking for help here, or for an old entry about it. */
const looksForHelp = (query: string): boolean => {
  const { isHeavy, matched } = detectCrisisSignals(query);
  return matched || isHeavy || /suicid|self.?harm|crisis|hotline|helpline|988/i.test(query);
};

function SearchResultsRoute({ navigation }: any): React.ReactElement {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<SearchCategory>("all");
  const entries = useStoredData<readonly JournalEntry[]>(({ journal }) =>
    journal.list(),
  );

  const { openSupport } = useCrisisCheck(navigation);

  const results = React.useMemo(
    () => searchContent(query, { journal: entries ?? [] }),
    [query, entries],
  );

  const handleResultPress = (id: string, type: SearchResultType): void => {
    if (type === "journal") {
      navigation.navigate("MainFlow", {
        screen: "JournalTab",
        params: { initial: false, screen: "JournalEntryDetail", params: { entryId: id } },
      }, { pop: true });
      return;
    }

    navigation.navigate("MindfulModal", practiceRoute(id), { pop: true });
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
      onCrisisSupport={looksForHelp(query) ? openSupport : undefined}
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
