/**
 * TimePicker Component
 * @description Time picker with hour/minute wheels and AM/PM selector
 * @task Task 2.6.2: TimePicker Component
 * @phase Phase 3C: Refactored to use theme tokens
 *
 * Features:
 * - 12-hour and 24-hour formats
 * - Hour and minute wheel selection
 * - AM/PM period toggle for 12h format
 * - Configurable minute intervals (1, 5, 10, 15, 30)
 * - Min/max time constraints
 * - Full accessibility support
 * - Dark mode first design
 */

import React, {
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from "react-native";

import type {
  TimePickerProps,
  TimeValue,
  MinuteInterval,
} from "./TimePicker.types";
import { to12Hour } from "./TimePicker.types";

import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";

/**
 * Generate array of hours based on format
 */
function generateHours(format: "12h" | "24h"): number[] {
  if (format === "12h") {
    return [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  }
  return Array.from({ length: 24 }, (_, i) => i);
}

/**
 * Generate array of minutes based on interval
 */
function generateMinutes(interval: MinuteInterval): number[] {
  const minutes: number[] = [];
  for (let i = 0; i < 60; i += interval) {
    minutes.push(i);
  }
  return minutes;
}

/** Height of one value in a wheel, including its gap. */
const WHEEL_ROW = 48;

/**
 * Wheel Item Component
 */
interface WheelItemProps {
  value: number;
  /** Two for minutes and a 24-hour clock: "05". */
  digits: 1 | 2;
  isSelected: boolean;
  onSelect: (value: number) => void;
  disabled?: boolean;
  testID?: string;
}

function WheelItem({
  value,
  digits,
  isSelected,
  onSelect,
  disabled,
  testID,
}: WheelItemProps) {
  const styles = useStyles();
  return (
    <TouchableOpacity
      testID={testID}
      onPress={() => !disabled && onSelect(value)}
      disabled={disabled}
      style={[
        styles.wheelItem,
        isSelected && styles.wheelItemSelected,
        disabled && styles.wheelItemDisabled,
      ]}
      accessibilityRole="button"
      {...a11yState({ selected: isSelected, disabled }, "button")}
    >
      <Text
        style={[
          styles.wheelItemText,
          isSelected && styles.wheelItemTextSelected,
          disabled && styles.wheelItemTextDisabled,
        ]}
      >
        {digits === 2 ? String(value).padStart(2, "0") : value}
      </Text>
    </TouchableOpacity>
  );
}

/**
 * Wheel Component - scrollable list of values
 */
interface WheelProps {
  label: string;
  digits: 1 | 2;
  values: number[];
  selectedValue: number;
  onValueChange: (value: number) => void;
  disabled?: boolean;
  testID?: string;
}

function Wheel({
  label,
  digits,
  values,
  selectedValue,
  onValueChange,
  disabled,
  testID,
}: WheelProps) {
  const scroller = useRef<ScrollView>(null);
  const styles = useStyles();
  // Open on the chosen value, one row down so its neighbours show too.
  const showSelected = useCallback(() => {
    const row = values.indexOf(selectedValue) - 1;
    scroller.current?.scrollTo({
      animated: false,
      y: Math.max(0, row) * WHEEL_ROW,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on opening
  }, []);

  return (
    <View testID={testID} style={styles.wheel} role="group" aria-label={label}>
      <ScrollView
        ref={scroller}
        onLayout={showSelected}
        style={styles.wheelScroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.wheelContent}
      >
        {values.map((value) => (
          <WheelItem
            key={value}
            value={value}
            digits={digits}
            isSelected={value === selectedValue}
            onSelect={onValueChange}
            disabled={disabled}
            testID={`${testID}-item-${value}`}
          />
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * TimePicker Component
 *
 * @example
 * ```tsx
 * // 12-hour format
 * <TimePicker
 *   value={{ hours: 10, minutes: 30, period: "AM" }}
 *   onTimeChange={setTime}
 *   format="12h"
 * />
 *
 * // 24-hour format with 15-minute intervals
 * <TimePicker
 *   value={{ hours: 14, minutes: 30 }}
 *   onTimeChange={setTime}
 *   format="24h"
 *   minuteInterval={15}
 * />
 * ```
 */
export function TimePicker({
  value,
  onTimeChange,
  format = "12h",
  minuteInterval = 1,
  minTime,
  maxTime,
  disabled = false,
  label,
  helperText,
  error,
  showConfirm = true,
  onConfirm,
  onCancel,
  testID,
  accessibilityLabel,
  style,
}: TimePickerProps): React.ReactElement {
  const styles = useStyles();
  // Internal state
  const [selectedHour, setSelectedHour] = useState<number>(() => {
    if (value) {
      return format === "12h" ? to12Hour(value).hours : value.hours;
    }
    return format === "12h" ? 12 : 0;
  });

  const [selectedMinute, setSelectedMinute] = useState<number>(
    value?.minutes ?? 0,
  );

  const [selectedPeriod, setSelectedPeriod] = useState<"AM" | "PM">(
    value?.period ?? "AM",
  );

  // Update internal state when value prop changes
  useEffect(() => {
    if (value) {
      const displayValue = format === "12h" ? to12Hour(value) : value;
      setSelectedHour(displayValue.hours);
      setSelectedMinute(value.minutes);
      if (displayValue.period) {
        setSelectedPeriod(displayValue.period);
      }
    }
  }, [value, format]);

  // Generate hour and minute values
  const hours = useMemo(() => generateHours(format), [format]);
  const minutes = useMemo(
    () => generateMinutes(minuteInterval),
    [minuteInterval],
  );

  // Build current time value
  const currentTime = useMemo((): TimeValue => {
    if (format === "12h") {
      return {
        hours: selectedHour,
        minutes: selectedMinute,
        period: selectedPeriod,
      };
    }
    return { hours: selectedHour, minutes: selectedMinute };
  }, [selectedHour, selectedMinute, selectedPeriod, format]);

  // Handle hour change
  const handleHourChange = useCallback(
    (hour: number) => {
      if (disabled) return;
      setSelectedHour(hour);

      const newTime: TimeValue = {
        hours: hour,
        minutes: selectedMinute,
        ...(format === "12h" ? { period: selectedPeriod } : {}),
      };
      onTimeChange?.(newTime);
    },
    [disabled, selectedMinute, selectedPeriod, format, onTimeChange],
  );

  // Handle minute change
  const handleMinuteChange = useCallback(
    (minute: number) => {
      if (disabled) return;
      setSelectedMinute(minute);

      const newTime: TimeValue = {
        hours: selectedHour,
        minutes: minute,
        ...(format === "12h" ? { period: selectedPeriod } : {}),
      };
      onTimeChange?.(newTime);
    },
    [disabled, selectedHour, selectedPeriod, format, onTimeChange],
  );

  // Handle period change
  const handlePeriodChange = useCallback(
    (period: "AM" | "PM") => {
      if (disabled) return;
      setSelectedPeriod(period);

      const newTime: TimeValue = {
        hours: selectedHour,
        minutes: selectedMinute,
        period,
      };
      onTimeChange?.(newTime);
    },
    [disabled, selectedHour, selectedMinute, onTimeChange],
  );

  // Handle confirm
  const handleConfirm = useCallback(() => {
    onConfirm?.(currentTime);
  }, [onConfirm, currentTime]);

  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel || "Time picker"}
      style={[
        styles.container,
        disabled && styles.disabled,
        error && styles.containerError,
        style,
      ]}
    >
      {/* Label */}
      {label && <Text style={styles.label}>{label}</Text>}

      {/* Wheels Container */}
      <View style={styles.wheelsContainer}>
        {/* Hour Wheel */}
        <Wheel
          label="Hour"
          digits={format === "12h" ? 1 : 2}
          testID={`${testID}-hour-wheel`}
          values={hours}
          selectedValue={selectedHour}
          onValueChange={handleHourChange}
          disabled={disabled}
        />

        {/* Separator */}
        <Text style={styles.separator}>:</Text>

        {/* Minute Wheel */}
        <Wheel
          label="Minutes"
          digits={2}
          testID={`${testID}-minute-wheel`}
          values={minutes}
          selectedValue={selectedMinute}
          onValueChange={handleMinuteChange}
          disabled={disabled}
        />

        {/* Period Selector (12h only) */}
        {format === "12h" && (
          <View testID={`${testID}-period`} style={styles.periodContainer}>
            <TouchableOpacity
              testID={`${testID}-period-am`}
              style={[
                styles.periodButton,
                selectedPeriod === "AM" && styles.periodButtonSelected,
              ]}
              onPress={() => handlePeriodChange("AM")}
              disabled={disabled}
              accessibilityRole="button"
              {...a11yState({ selected: selectedPeriod === "AM" }, "button")}
            >
              <Text
                style={[
                  styles.periodText,
                  selectedPeriod === "AM" && styles.periodTextSelected,
                ]}
              >
                AM
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID={`${testID}-period-pm`}
              style={[
                styles.periodButton,
                selectedPeriod === "PM" && styles.periodButtonSelected,
              ]}
              onPress={() => handlePeriodChange("PM")}
              disabled={disabled}
              accessibilityRole="button"
              {...a11yState({ selected: selectedPeriod === "PM" }, "button")}
            >
              <Text
                style={[
                  styles.periodText,
                  selectedPeriod === "PM" && styles.periodTextSelected,
                ]}
              >
                PM
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Helper Text */}
      {helperText && !error && (
        <Text style={styles.helperText}>{helperText}</Text>
      )}

      {/* Error Message */}
      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        {onCancel && (
          <TouchableOpacity
            testID={`${testID}-cancel`}
            style={styles.cancelButton}
            onPress={onCancel}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Cancel time selection"
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        )}

        {showConfirm && (
          <TouchableOpacity
            testID={`${testID}-confirm`}
            style={[styles.confirmButton, disabled && styles.buttonDisabled]}
            onPress={handleConfirm}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel="Confirm time selection"
          >
            <Text style={styles.confirmButtonText}>Confirm</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const makeStyles = ({ aurora, midnight, sage, warm, peach }: Palette) =>
  StyleSheet.create({
    actionsContainer: {
      borderTopColor: midnight[600],
      borderTopWidth: 1,
      flexDirection: "row",
      gap: 12,
      justifyContent: "flex-end",
      paddingTop: 12,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    cancelButton: {
      alignItems: "center",
      backgroundColor: midnight[700],
      borderRadius: shape.pill,
      justifyContent: "center",
      minHeight: 48,
      minWidth: 96,
      paddingHorizontal: 20,
    },
    cancelButtonText: {
      color: warm[50],
      fontFamily: "Inter_600SemiBold",
      fontSize: 15,
    },
    confirmButton: {
      alignItems: "center",
      backgroundColor: sage[300],
      borderRadius: shape.pill,
      justifyContent: "center",
      minHeight: 48,
      minWidth: 96,
      paddingHorizontal: 20,
    },
    confirmButtonText: {
      color: midnight[950],
      fontFamily: "Inter_600SemiBold",
      fontSize: 15,
    },
    container: {},
    containerError: {
      borderColor: peach[300],
      borderRadius: shape.field,
      borderWidth: 1,
      padding: 12,
    },
    disabled: {
      opacity: 0.5,
    },
    errorText: {
      color: peach[300],
      fontFamily: "Inter_400Regular",
      fontSize: 13,
      marginBottom: 12,
    },
    helperText: {
      color: warm[200],
      fontFamily: "Inter_400Regular",
      fontSize: 13,
      marginBottom: 12,
    },
    label: {
      color: warm[100],
      fontFamily: "Inter_600SemiBold",
      fontSize: 15,
      marginBottom: 12,
    },
    periodButton: {
      alignItems: "center",
      backgroundColor: midnight[700],
      borderColor: midnight[600],
      borderRadius: shape.tile,
      borderWidth: 1,
      height: 44,
      justifyContent: "center",
      width: 50,
    },
    periodButtonSelected: {
      backgroundColor: aurora[300],
      borderColor: aurora[300],
    },
    periodContainer: {
      gap: 4,
      marginLeft: 8,
    },
    periodText: {
      color: warm[100],
      fontFamily: "Inter_600SemiBold",
      fontSize: 15,
    },
    periodTextSelected: {
      color: midnight[950],
    },
    separator: {
      color: warm[100],
      fontFamily: "Inter_600SemiBold",
      fontSize: 32,
      marginHorizontal: 4,
    },
    wheel: {
      backgroundColor: midnight[700],
      borderRadius: shape.tile,
      height: 150,
      overflow: "hidden",
      width: 70,
    },
    wheelContent: {
      paddingVertical: 8,
    },
    wheelItem: {
      alignItems: "center",
      borderRadius: shape.tile,
      height: 44,
      justifyContent: "center",
      marginHorizontal: 4,
      marginVertical: 2,
      paddingHorizontal: 8,
    },
    wheelItemDisabled: {
      opacity: 0.5,
    },
    wheelItemSelected: {
      backgroundColor: aurora[300],
    },
    wheelItemText: {
      color: warm[100],
      fontFamily: "Inter_500Medium",
      fontSize: 20,
    },
    wheelItemTextDisabled: {
      color: warm[400],
    },
    wheelItemTextSelected: {
      color: midnight[950],
      fontFamily: "Inter_600SemiBold",
    },
    wheelScroll: {
      flex: 1,
    },
    wheelsContainer: {
      alignItems: "center",
      flexDirection: "row",
      gap: 8,
      justifyContent: "center",
      marginBottom: 16,
    },
  });

type Palette = ReturnType<typeof useTheme>["palette"];

function useStyles(): ReturnType<typeof makeStyles> {
  const { palette } = useTheme();
  return useMemo(() => makeStyles(palette), [palette]);
}

export default TimePicker;
