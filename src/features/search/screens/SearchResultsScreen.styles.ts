/**
 * SearchResultsScreen sidecar styles — split out so the screen body stays
 * under the S9 600 LoC cap.
 */

import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  clearButton: {
    alignItems: "center",
    borderRadius: 999,
    height: 32,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44,
    width: 32,
  },
  countLine: {
    marginBottom: 12,
    marginTop: 18,
  },
  crisisLink: {
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  filterRow: {
    marginBottom: 16,
    marginTop: 12,
  },
  iconButton: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  list: {
    gap: 8,
  },
  scroll: {
    paddingBottom: 80,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  searchField: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    flex: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  searchInput: {
    // The whole height of the field takes the press, and shows where typing goes.
    alignSelf: "stretch",
    flex: 1,
    fontSize: 16,
    minWidth: 0,
    paddingVertical: 0,
  },
  searchRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
  section: {
    marginBottom: 4,
    marginTop: 8,
  },
  stateBlock: {
    gap: 8,
    paddingTop: 32,
  },
  stateBody: {
    fontSize: 14,
    lineHeight: 21,
  },
  stateHeadline: {
    fontSize: 28,
    lineHeight: 34,
  },
});

export const sectionStyles = StyleSheet.create({
  accentBar: {
    borderBottomRightRadius: 4,
    borderTopRightRadius: 4,
    bottom: 8,
    left: 0,
    opacity: 0.65,
    position: "absolute",
    top: 8,
    width: 3,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  journalBody: {
    flex: 1,
    paddingLeft: 12,
  },
  journalDot: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    opacity: 0.5,
  },
  journalHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    marginBottom: 4,
  },
  journalInner: {
    flexDirection: "row",
    minHeight: 64,
    position: "relative",
  },
  journalMood: {
    fontSize: 12,
  },
  link: {
    alignItems: "center",
    height: 28,
    justifyContent: "center",
    minHeight: 28,
    paddingHorizontal: 4,
  },
  linkText: {
    fontSize: 12,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  rowCaption: {
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  rowCard: {
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowIcon: {
    flexShrink: 0,
    marginRight: 12,
  },
  rowInner: {
    alignItems: "center",
    flexDirection: "row",
  },
  rowTitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  rowTouchable: {
    width: "100%",
  },
});
