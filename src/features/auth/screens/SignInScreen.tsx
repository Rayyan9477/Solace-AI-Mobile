/**
 * SignInScreen — prototype v4.2 #02 reskin (Sprint 7).
 *
 * midnight[950] bg with SmokeBlob wash. Back button header, Fraunces
 * italic headline, two GlassInputs, forgot-password link, sage CTA,
 * and sign-up footer link.
 *
 * Maps to `prototypes/screens/02-signin.js`.
 */

import React, { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useReducedMotion } from "@/shared/hooks/useReducedMotion";
import { useTheme } from "@/shared/theme/useTheme";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { Button } from "@/shared/components/atoms/buttons/Button";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import {
  BracketLabel,
  SmokeBlob,
} from "@/shared/components/primitives";
import { GlassInput } from "@/shared/components/molecules/forms/GlassInput";
import { KeepSignedIn } from "../components/KeepSignedIn";
import { validateSignIn } from "./signInValidation";

/**
 * Hint read out when the CTA is disabled. A disabled control with no stated
 * reason is the same accessibility failure as a button that silently does
 * nothing, just in a different costume.
 */
const DISABLED_CTA_HINT =
  "Enter your email address and password to enable sign in";

export interface SignInScreenProps {
  onBack: () => void;
  onSignIn: (email: string, password: string, keep?: boolean) => void;
  /** Asks whether to stay signed in. Left out where that is not a question. */
  keepSignedIn?: { initially: boolean };
  onForgotPassword: () => void;
  /** Offers a new confirmation link, after a refused sign-in. */
  onConfirmEmail?: () => void;
  onSignUp: () => void;
  loading?: boolean;
  errorMessage?: string;
  /** Context shown above the form, e.g. the demo label or an expired session. */
  notice?: string;
  /** When given, offers crisis support without signing in. */
  onCrisisSupport?: () => void;
  testID?: string;
}

export function SignInScreen({
  onBack,
  onSignIn,
  keepSignedIn,
  onForgotPassword,
  onConfirmEmail,
  onSignUp,
  loading = false,
  errorMessage,
  notice,
  onCrisisSupport,
  testID = "sign-in-screen",
}: SignInScreenProps): React.ReactElement {
  const { palette } = useTheme();
  const _reducedMotion = useReducedMotion();

  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [keep, setKeep] = useState(keepSignedIn?.initially);

  // A field is "touched" once the user has typed into it. Errors are withheld
  // until then: an untouched empty form is invalid, but scolding someone who
  // has not started typing is hostile, and the disabled CTA already carries
  // the message via its hint.
  const [emailTouched, setEmailTouched] = useState<boolean>(false);
  const [passwordTouched, setPasswordTouched] = useState<boolean>(false);

  const validation = useMemo(
    () => validateSignIn(email, password),
    [email, password],
  );

  const emailError = emailTouched ? validation.emailError : undefined;
  const passwordError = passwordTouched ? validation.passwordError : undefined;

  const handleEmailChange = (text: string): void => {
    setEmailTouched(true);
    setEmail(text);
  };

  const handlePasswordChange = (text: string): void => {
    setPasswordTouched(true);
    setPassword(text);
  };

  const handleSignIn = (): void => {
    // The CTA is already disabled while invalid; this guard covers the case
    // where a press still lands (platform quirks, automation) so the screen
    // can never hand the adapter credentials it has itself rejected.
    if (!validation.isValid) {
      setEmailTouched(true);
      setPasswordTouched(true);
      return;
    }
    if (keep === undefined) onSignIn(email.trim(), password);
    else onSignIn(email.trim(), password, keep);
  };

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={styles.screen}
    >
      {/* Ambient smoke wash — top-right corner */}
      <SmokeBlob
        tint="aurora"
        size={280}
        opacity={0.22}
        style={styles.smokeBlob}
      />

      {/* Header row: back button · title · spacer */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          testID="back-button"
          style={[
            styles.backButton,
            {
              backgroundColor: palette.midnight[800],
              borderColor: palette.midnight[600],
            },
          ]}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <AppIcon name="arrow-left" size={18} color={palette.warm[400]} />
        </TouchableOpacity>

        <BracketLabel variant="peach" style={styles.headerLabel}>
          SIGN IN
        </BracketLabel>

        {/* Spacer mirrors back button width for optical centering */}
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoid}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Headline */}
          <Text
            accessibilityRole="header"
            style={[styles.headline, { color: palette.warm[50] }]}
          >
            Welcome back
          </Text>

          {/* Subtitle */}
          <Text
            style={[styles.subtitle, { color: palette.warm[400] }]}
            accessibilityRole="text"
          >
            Sign in to continue your journey
          </Text>

          {notice ? (
            <Text
              testID="sign-in-notice"
              style={[
                styles.notice,
                { borderColor: palette.warm[500], color: palette.warm[100] },
              ]}
            >
              {notice}
            </Text>
          ) : null}

          {/* Email input — testID="email" so inner TextInput exposes "email-input" with accessibilityLabel */}
          <View style={styles.inputWrap}>
            <GlassInput
              testID="email"
              value={email}
              onChangeText={handleEmailChange}
              placeholder="you@example.com"
              iconName="mail"
              keyboardType="email-address"
              autoComplete="email"
              onSubmitEditing={handleSignIn}
              errorText={emailError}
              // Folding the message into the label is what makes the error
              // reachable when a screen reader focuses the field itself —
              // the alert below only fires as it appears.
              accessibilityLabel={
                emailError ? `Email address, ${emailError}` : "Email address"
              }
            />
          </View>

          {/* Password row: input + forgot link */}
          <View style={styles.inputWrap}>
            <GlassInput
              testID="password"
              value={password}
              onChangeText={handlePasswordChange}
              placeholder="Password"
              iconName="lock"
              secureTextEntry
              autoComplete="current-password"
              onSubmitEditing={handleSignIn}
              errorText={passwordError}
              accessibilityLabel={
                passwordError ? `Password, ${passwordError}` : "Password"
              }
            />
            <TouchableOpacity
              testID="forgot-password-link"
              style={styles.forgotLink}
              onPress={onForgotPassword}
              accessibilityRole="link"
              accessibilityLabel="Forgot password"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text
                style={[styles.forgotText, { color: palette.peach[300] }]}
              >
                Forgot password?
              </Text>
            </TouchableOpacity>
          </View>

          {keep !== undefined ? <KeepSignedIn isOn={keep} onChange={setKeep} /> : null}

          {/* Error message */}
          {errorMessage ? (
            <Text
              testID="error-message"
              accessibilityRole="alert"
              style={[styles.errorMessage, { color: palette.peach[300] }]}
            >
              {errorMessage}
            </Text>
          ) : null}

          {onConfirmEmail ? (
            <TouchableOpacity
              testID="confirm-email-link"
              style={styles.confirmLink}
              onPress={onConfirmEmail}
              accessibilityRole="button"
            >
              <Text style={[styles.signUpText, { color: palette.aurora[300] }]}>
                New here? You may still have to confirm your email address
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* Sign In CTA */}
          <Button
            testID="sign-in-button"
            label="Sign in"
            variant="primary"
            fullWidth
            loading={loading}
            disabled={loading || !validation.isValid}
            onPress={handleSignIn}
            accessibilityLabel="Sign in"
            accessibilityHint={validation.isValid ? undefined : DISABLED_CTA_HINT}
            style={{
              ...styles.signInButton,
              backgroundColor: palette.sage[500],
            }}
            labelStyle={{ color: palette.midnight[950] }}
          />

          {/* Sign Up footer link */}
          <TouchableOpacity
            testID="sign-up-link"
            style={styles.signUpLink}
            onPress={onSignUp}
            accessibilityRole="link"
            accessibilityLabel="Don't have an account? Sign up"
            hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}
          >
            <Text style={[styles.signUpText, { color: palette.warm[400] }]}>
              {"Don't have an account? "}
              <Text style={[styles.signUpHighlight, { color: palette.aurora[300] }]}>
                Sign up
              </Text>
            </Text>
          </TouchableOpacity>

          {/* Reachable whatever happens to sign-in: help must not need an account */}
          {onCrisisSupport ? (
            <TouchableOpacity
              testID="sign-in-crisis-support"
              style={styles.crisisLink}
              onPress={onCrisisSupport}
              accessibilityRole="button"
              accessibilityLabel="Need help now? Crisis support"
              accessibilityHint="Opens phone and text lines. No account needed"
            >
              <Text style={[styles.crisisText, { color: palette.peach[300] }]}>
                Need help now? Crisis support
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  confirmLink: { justifyContent: "center", minHeight: 44 },
  crisisLink: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    minHeight: 44,
  },
  crisisText: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 16,
  },
  errorMessage: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
    marginBottom: 8,
    textAlign: "center",
  },
  forgotLink: {
    alignSelf: "flex-end",
    marginTop: 8,
    minHeight: 44,
    paddingVertical: 10,
  },
  forgotText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
  },
  headerLabel: {
    textAlign: "center",
  },
  headerRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  headerSpacer: {
    height: 44,
    width: 44,
  },
  headline: {
    fontFamily: "Fraunces_400Regular_Italic",
    fontSize: 32,
    fontStyle: "italic",
    lineHeight: 38,
    marginBottom: 8,
    marginTop: 8,
  },
  inputWrap: {
    marginBottom: 12,
  },
  keyboardAvoid: {
    flex: 1,
  },
  notice: {
    borderRadius: 12,
    borderWidth: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 21,
    marginBottom: 20,
    padding: 12,
  },
  screen: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 40,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  signInButton: {
    borderRadius: 24,
    marginBottom: 24,
    marginTop: 8,
  },
  signUpHighlight: {
    fontFamily: "Inter_500Medium",
    textDecorationLine: "underline",
  },
  signUpLink: {
    alignItems: "center",
    marginTop: 8,
    minHeight: 44,
    paddingVertical: 10,
  },
  signUpText: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    textAlign: "center",
  },
  smokeBlob: {
    position: "absolute",
    right: -60,
    top: -20,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 21,
    marginBottom: 24,
  },
});

export default SignInScreen;
