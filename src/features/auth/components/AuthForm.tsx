/** The frame every account form shares, in the style of the sign-in screen. */
import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { BracketLabel, SmokeBlob } from "@/shared/components/primitives";
import { useTheme } from "@/shared/theme/useTheme";
import { passwordRules } from "../passwordRules";

export interface AuthFormProps {
  /** Small bracketed title, e.g. "Sign up". */
  label: string;
  headline: string;
  subtitle?: string;
  onBack?: () => void;
  /** Help must never depend on having an account. */
  onCrisisSupport: () => void;
  children: React.ReactNode;
  testID: string;
}

export function AuthForm({
  label,
  headline,
  subtitle,
  onBack,
  onCrisisSupport,
  children,
  testID,
}: AuthFormProps): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]}>
      <SmokeBlob tint="aurora" size={280} opacity={0.22} style={styles.blob} />
      <View style={styles.header}>
        {onBack ? (
          <TouchableOpacity
            testID="back-button"
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[
              styles.back,
              { backgroundColor: palette.midnight[800], borderColor: palette.midnight[600] },
            ]}
          >
            <AppIcon name="arrow-left" size={18} color={palette.warm[200]} />
          </TouchableOpacity>
        ) : (
          <View style={styles.spacer} />
        )}
        <BracketLabel variant="peach">{label}</BracketLabel>
        <View style={styles.spacer} />
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.fill}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.column}>
            <Text
              accessibilityRole="header"
              style={[
                styles.headline,
                {
                  color: palette.warm[50],
                  fontFamily: typography.fontFamily.displayRegular,
                },
              ]}
            >
              {headline}
            </Text>
            {subtitle ? (
              <Text
                style={[
                  styles.subtitle,
                  { color: palette.warm[200], fontFamily: typography.fontFamily.sans },
                ]}
              >
                {subtitle}
              </Text>
            ) : null}
            {children}
            <TouchableOpacity
              testID="crisis-support-link"
              onPress={onCrisisSupport}
              accessibilityRole="button"
              accessibilityHint="Opens phone and text lines. No account needed"
              style={styles.crisis}
            >
              <Text
                style={{
                  color: palette.peach[300],
                  fontFamily: typography.fontFamily.sansMedium,
                }}
              >
                Need help now? Crisis support
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

/** Something the person has to know: a failure, or that it worked. */
export function FormMessage({
  children,
  isError = false,
}: {
  children: string;
  isError?: boolean;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <Text
      testID={isError ? "form-error" : "form-message"}
      accessibilityRole={isError ? "alert" : undefined}
      accessibilityLiveRegion="polite"
      style={[
        styles.message,
        {
          borderColor: isError ? palette.peach[300] : palette.sage[300],
          color: isError ? palette.peach[300] : palette.warm[100],
          fontFamily: typography.fontFamily.sans,
        },
      ]}
    >
      {children}
    </Text>
  );
}

/** Shows what a new password still needs, while it is typed. */
export function PasswordChecklist({
  password,
}: {
  password: string;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View style={styles.rules} testID="password-rules">
      {passwordRules(password).map(({ id, isMet, label }) => (
        <View
          key={id}
          testID={`rule-${id}`}
          style={styles.rule}
          accessible
          accessibilityLabel={`${label}: ${isMet ? "done" : "still needed"}`}
        >
          <AppIcon
            name={isMet ? "check" : "ellipse-outline"}
            size={14}
            color={isMet ? palette.sage[300] : palette.warm[400]}
          />
          <Text
            style={{
              color: isMet ? palette.sage[300] : palette.warm[200],
              fontFamily: typography.fontFamily.sans,
              fontSize: 13,
            }}
          >
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    alignItems: "center",
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  blob: { position: "absolute", right: -80, top: -80 },
  column: { alignSelf: "center", gap: 16, maxWidth: 440, width: "100%" },
  crisis: { alignItems: "center", justifyContent: "center", minHeight: 44 },
  fill: { flex: 1 },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  headline: { fontSize: 32, lineHeight: 38 },
  message: {
    borderRadius: 16,
    borderWidth: 1,
    fontSize: 14,
    lineHeight: 20,
    padding: 14,
  },
  rule: {
    alignItems: "center",
    flexBasis: 160,
    flexDirection: "row",
    flexGrow: 1,
    gap: 8,
  },
  rules: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  scroll: {
    flexGrow: 1,
    paddingBottom: 32,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  spacer: { height: 44, width: 44 },
  subtitle: { fontSize: 15, lineHeight: 22 },
});
