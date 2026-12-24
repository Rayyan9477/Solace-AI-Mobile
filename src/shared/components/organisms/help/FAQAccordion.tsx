/**
 * FAQAccordion Component
 * @description Expandable/collapsible FAQ accordion item
 * @task Task 2.10.2: FAQAccordion Component
 * @phase Phase 3C: Refactored to use theme tokens
 */

import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import type { FAQAccordionProps } from "./FAQAccordion.types";
import { palette } from "../../../theme";
import { a11yState } from "@/shared/utils/a11y";

export function FAQAccordion({
  id,
  question,
  answer,
  isExpanded = false,
  onPress,
  style,
  testID,
  accessibilityLabel,
}: FAQAccordionProps): React.ReactElement {
  const handlePress = () => onPress?.(id);

  return (
    <TouchableOpacity
      testID={testID}
      accessibilityLabel={accessibilityLabel || `FAQ: ${question}`}
      accessibilityRole="button"
      {...a11yState({ expanded: isExpanded }, "button")}
      style={[styles.container, style]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      {/* Question Row */}
      <View style={styles.questionRow}>
        <Text style={styles.question}>{question}</Text>
        <Text style={styles.chevron}>{isExpanded ? "▲" : "▼"}</Text>
      </View>

      {/* Answer (only visible when expanded) */}
      {isExpanded && (
        <View style={styles.answerContainer}>
          <Text testID="answer-text" style={styles.answer}>
            {answer}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  answer: {
    color: palette.warm[200],
    fontSize: 14,
    lineHeight: 20,
  },
  answerContainer: {
    marginTop: 12,
  },
  chevron: {
    color: palette.warm[50],
    fontSize: 20,
  },
  container: {
    backgroundColor: palette.midnight[600],
    borderRadius: 12,
    padding: 16,
  },
  question: {
    color: palette.warm[50],
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 21,
  },
  questionRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
});

export default FAQAccordion;
