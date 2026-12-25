/**
 * StatCard Component
 * @description Dashboard stat card with date, title, description, and circular progress
 * @task Task 2.10.3: StatCard Component
 * @phase Phase 3C: Refactored to use theme tokens
 */

import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import type { StatCardProps } from "./StatCard.types";
import { formatStatDate, calculateProgressPercentage } from "./StatCard.types";
import { palette } from "../../../theme";
import { shape } from "@/shared/theme/shape";

export function StatCard({
  id,
  date,
  title,
  description,
  score,
  maxScore = 100,
  progressColor,
  onPress,
  style,
  testID,
  accessibilityLabel,
}: StatCardProps): React.ReactElement {
  const dateLabel = formatStatDate(date);
  const progressPercentage = calculateProgressPercentage(score, maxScore);
  const handlePress = () => onPress?.(id);

  const Container = onPress ? TouchableOpacity : View;
  const containerProps = onPress
    ? {
        onPress: handlePress,
        accessibilityRole: "button" as const,
        activeOpacity: 0.7,
      }
    : {};

  return (
    <Container
      testID={testID}
      accessibilityLabel={accessibilityLabel || `Stat: ${title}, Score: ${score}`}
      style={[styles.container, style]}
      {...containerProps}
    >
      {/* Date Badge */}
      <View testID="date-badge" style={styles.dateBadge}>
        <Text style={styles.dateText}>{dateLabel}</Text>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.description} numberOfLines={1}>
          {description}
        </Text>
      </View>

      {/* Circular Progress */}
      <View testID="progress-circle" style={styles.progressContainer}>
        <View style={[styles.progressCircle, { borderColor: progressColor, borderWidth: 4 }]}>
          <Text style={styles.scoreText}>{score}</Text>
        </View>
      </View>
    </Container>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    backgroundColor: palette.midnight[600],
    borderRadius: shape.field,
    flexDirection: "row",
    padding: 12,
  },
  content: {
    flex: 1,
    marginLeft: 12,
  },
  dateBadge: {
    alignItems: "center",
    backgroundColor: palette.midnight[700],
    borderRadius: shape.tile,
    paddingHorizontal: 8,
    paddingVertical: 8,
    width: 56,
  },
  dateText: {
    color: palette.warm[50],
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    textAlign: "center",
  },
  description: {
    color: palette.warm[400],
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  progressCircle: {
    alignItems: "center",
    borderRadius: shape.pill,
    height: 64,
    justifyContent: "center",
    width: 64,
  },
  progressContainer: {
    marginLeft: 12,
  },
  scoreText: {
    color: palette.warm[50],
    fontSize: 20,
    fontWeight: "700",
  },
  title: {
    color: palette.warm[50],
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
  },
});

export default StatCard;
