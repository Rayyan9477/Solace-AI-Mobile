/** The frame every account form shares, in the style of the sign-in screen. */
import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { CrisisLink } from "@/shared/components/molecules/feedback/CrisisLink";
import { FlowFooter } from "@/shared/components/molecules/steps/Steps";
import { HelpContext } from "@/shared/layout/Help";
import { useIsShortWindow } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { passwordRules } from "../passwordRules";

export interface AuthFormProps {
  headline: string;
  subtitle?: string;
  onBack?: () => void;
  /** Help must never depend on having an account. Left out only where the page around has it. */
  onCrisisSupport?: () => void;
  crisisTestID?: string;
  /** The main button where pages follow each other: at the bottom, on each in the same place. */
  footer?: React.ReactNode;
  children?: React.ReactNode;
  testID: string;
}

export function AuthForm({
  headline,
  subtitle,
  onBack,
  onCrisisSupport,
  crisisTestID,
  footer,
  children,
  testID,
}: AuthFormProps): React.ReactElement {
  const { palette, typography } = useTheme();
  // In the app the title bar has "Help" already.
  const hasHelp = React.useContext(HelpContext) !== null;
  // Zoomed in or held sideways nothing stays put: it would cover the fields.
  const isShort = useIsShortWindow();
  const end = (
    <>
      {footer ? <FlowFooter>{footer}</FlowFooter> : null}
      {onCrisisSupport && !hasHelp ? (
        <CrisisLink onPress={onCrisisSupport} testID={crisisTestID} />
      ) : null}
    </>
  );
  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]}>
      <View style={styles.page}>
      {onBack || hasHelp ? <PageHeader onBack={onBack} leaveLabel="Go back" /> : null}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.fill}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, !onBack && !hasHelp && styles.topSpace]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.column}>
            <Text
              accessibilityRole="header"
              style={[
                styles.headline,
                { color: palette.warm[50], fontFamily: typography.fontFamily.display },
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
          </View>
          {isShort ? end : null}
        </ScrollView>
        {isShort ? null : end}
      </KeyboardAvoidingView>
      </View>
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
              fontSize: 14,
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
  column: { gap: 16 },
  fill: { flex: 1 },
  headline: { fontSize: 32, lineHeight: 38 },
  message: {
    borderRadius: shape.field,
    borderWidth: 1,
    fontSize: 16,
    lineHeight: 23,
    padding: 14,
  },
  /** One narrow column, the title bar included: a line of 440 is enough for a form. */
  page: { alignSelf: "center", flex: 1, maxWidth: 480, width: "100%" },
  rule: {
    alignItems: "center",
    flexBasis: 160,
    flexDirection: "row",
    flexGrow: 1,
    gap: 8,
  },
  rules: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  scroll: { flexGrow: 1, paddingBottom: 24, paddingHorizontal: 20 },
  subtitle: { fontSize: 16, lineHeight: 23 },
  topSpace: { paddingTop: 32 },
});
