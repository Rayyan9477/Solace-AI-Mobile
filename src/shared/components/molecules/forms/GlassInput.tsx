/**
 * GlassInput — glass-backed text input molecule (prototype v4.2)
 *
 * Used on screen 02 Sign In and screen 36 Search. Wraps RN TextInput with:
 *   - midnight[700] glass background + 1px rgba border
 *   - optional Lucide prefix icon via AppIcon
 *   - optional password eye-toggle suffix (auto-shown when secureTextEntry=true)
 *   - error text below in peach[300]
 */

import React, { useState } from "react";
import {
  Platform,
  type TextStyle,
  View,
  TextInput,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { useHaptic } from "@/shared/hooks/useHaptic";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { a11yState } from "@/shared/utils/a11y";

export interface GlassInputProps {
  value: string;
  onChangeText: (text: string) => void;
  /** Stays in sight above the field while it is filled in. */
  label?: string;
  /** An example, where one helps. */
  placeholder?: string;
  /** Lucide icon name for prefix; rendered via AppIcon */
  iconName?: string;
  /** Password mode; auto-shows eye/eye-off toggle */
  secureTextEntry?: boolean;
  keyboardType?:
    | "default"
    | "email-address"
    | "numeric"
    | "number-pad"
    | "phone-pad";
  autoComplete?:
    | "email"
    | "password"
    | "current-password"
    | "new-password"
    | "name"
    | "off";
  maxLength?: number;
  autoFocus?: boolean;
  /** Enter, or the keyboard's return key. */
  onSubmitEditing?: () => void;
  /** Shown below input in peach[300] when set */
  errorText?: string;
  accessibilityLabel: string;
  testID?: string;
}

/** The whole field shows the focus, not just the text part of it. */
export const NO_OUTLINE = (
  Platform.OS === "web" ? { outlineStyle: "none" } : null
) as TextStyle | null;

export function GlassInput({
  value,
  onChangeText,
  label,
  placeholder,
  iconName,
  secureTextEntry = false,
  keyboardType = "default",
  autoComplete,
  maxLength,
  autoFocus,
  onSubmitEditing,
  errorText,
  accessibilityLabel,
  testID,
}: GlassInputProps): React.ReactElement {
  const { palette } = useTheme();
  const haptic = useHaptic();
  // Never "Sam@Example.com" or a corrected password. Notes are written normally.
  const isCredential =
    autoComplete === "email" || Boolean(autoComplete?.includes("password"));
  const [isFocused, setIsFocused] = useState(false);
  const [hidden, setHidden] = useState(secureTextEntry);

  const toggleHidden = () => {
    haptic.light();
    setHidden((prev) => !prev);
  };

  return (
    <View testID={testID}>
      {label ? (
        // The field carries the name for screen readers.
        <Text
          style={[styles.label, { color: palette.warm[100] }]}
          aria-hidden
          accessibilityElementsHidden
        >
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.container,
          {
            backgroundColor: palette.midnight[700],
            borderColor: isFocused
              ? palette.aurora[300]
              : errorText
                ? palette.peach[300]
                : palette.midnight[600],
          },
        ]}
      >
        {iconName ? (
          <View
            style={styles.prefixIcon}
            accessibilityElementsHidden
            aria-hidden
            importantForAccessibility="no-hide-descendants"
          >
            <AppIcon name={iconName} size={24} color={palette.warm[400]} />
          </View>
        ) : null}

        <TextInput
          testID={testID ? `${testID}-input` : undefined}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={palette.warm[500]}
          secureTextEntry={secureTextEntry ? hidden : false}
          keyboardType={keyboardType}
          autoComplete={autoComplete}
          autoCapitalize={
            isCredential
              ? "none"
              : autoComplete === "name"
                ? "words"
                : undefined
          }
          autoCorrect={isCredential ? false : undefined}
          maxLength={maxLength}
          autoFocus={autoFocus}
          onSubmitEditing={onSubmitEditing}
          // With a keyboard, Enter must not lose the place when the answer is no.
          blurOnSubmit={Platform.OS !== "web"}
          accessibilityLabel={accessibilityLabel}
          onBlur={() => setIsFocused(false)}
          onFocus={() => setIsFocused(true)}
          style={[
            styles.input,
            NO_OUTLINE,
            {
              color: palette.warm[50],
            },
          ]}
        />

        {secureTextEntry ? (
          <TouchableOpacity
            testID={testID ? `${testID}-toggle` : undefined}
            onPress={toggleHidden}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.toggleButton}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
          >
            <AppIcon
              name={hidden ? "eye" : "eye-off"}
              size={22}
              color={palette.warm[400]}
            />
          </TouchableOpacity>
        ) : null}
      </View>

      {errorText ? (
        <Text
          testID={testID ? `${testID}-error` : undefined}
          style={[styles.errorText, { color: palette.peach[300] }]}
          accessibilityRole="alert"
        >
          {errorText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    borderRadius: shape.field,
    // Always this wide, so that nothing moves when the ring appears.
    borderWidth: 2,
    flexDirection: "row",
    minHeight: 52,
    paddingHorizontal: 14,
  },
  errorText: {
    fontSize: 14,
    marginTop: 6,
  },
  input: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
    // Browsers give a field a width of its own, and push what follows out.
    minWidth: 0,
    paddingVertical: 13,
  },
  label: { fontFamily: "Inter_500Medium", fontSize: 16, marginBottom: 6 },
  prefixIcon: {
    marginRight: 10,
  },
  toggleButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    marginLeft: 4,
    width: 44,
  },
});

export default GlassInput;
