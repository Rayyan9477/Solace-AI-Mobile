/** Styles of the search page, kept beside it. */

import { StyleSheet } from "react-native";
import { shape } from "@/shared/theme/shape";

export const styles = StyleSheet.create({
  card: { flexGrow: 1, padding: 16 },
  cardWrap: { flexBasis: "100%", flexGrow: 1 },
  clearButton: { alignItems: "center", height: 44, justifyContent: "center", width: 44 },
  crisisLink: {
    alignItems: "center",
    borderRadius: shape.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 16,
  },
  entry: { gap: 4 },
  half: { flexBasis: "48%" },
  heading: { fontSize: 22, lineHeight: 28 },
  list: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  meta: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  row: { alignItems: "center", flexDirection: "row", gap: 12 },
  scroll: { gap: 12, paddingBottom: 32, paddingHorizontal: 20 },
  searchField: {
    alignItems: "center",
    borderRadius: shape.field,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 56,
    paddingLeft: 16,
    paddingRight: 6,
  },
  searchInput: {
    // The whole height of the field takes the press, and shows where typing goes.
    alignSelf: "stretch",
    flex: 1,
    fontSize: 16,
    minWidth: 0,
    paddingVertical: 0,
  },
  searchRow: { paddingBottom: 12, paddingHorizontal: 20 },
  section: { gap: 12, marginTop: 12 },
  soft: { fontSize: 14, lineHeight: 21 },
  stateBlock: { gap: 12, paddingTop: 12 },
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  title: { fontSize: 18, lineHeight: 24 },
  words: { flex: 1, gap: 2 },
});
