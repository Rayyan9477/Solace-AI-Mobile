/**
 * Where the links in our emails lead: confirming an address, and choosing a
 * new password. They work whether or not anyone is signed in here, because the
 * email may be opened on another device.
 */
import React from "react";
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from "@react-navigation/native-stack";
import type { NavigationProp } from "@react-navigation/native";

import { AuthForm, FormMessage } from "../../features/auth/components/AuthForm";
import { NewPasswordScreen } from "../../features/auth/screens/NewPasswordScreen";
import { emailProblem } from "../../features/auth/screens/signInValidation";
import { GlassInput } from "../../shared/components/molecules/forms/GlassInput";
import { Button } from "../../shared/components/atoms/buttons/Button";
import type {
  AccountLinkParamList,
  RootStackParamList,
} from "../../shared/types/navigation";
import {
  requestPasswordReset,
  resendVerification,
  resetPassword,
  verifyEmail,
  type ActionResult,
} from "../accountActions";
import { closeFlow } from "./closeFlow";

type Props<Route extends keyof AccountLinkParamList> = NativeStackScreenProps<
  AccountLinkParamList,
  Route
>;

const Stack = createNativeStackNavigator<AccountLinkParamList>();

const BROKEN_LINK: ActionResult = {
  linkIsDead: true,
  message: "This link is incomplete. Copy the whole link from the email, or ask for a new one.",
  ok: false,
};

const openCrisisSupport = (
  navigation: Pick<NavigationProp<AccountLinkParamList>, "getParent">,
): void =>
  navigation
    .getParent<NavigationProp<RootStackParamList>>()
    ?.navigate("CrisisModal", { screen: "CrisisSupport" });

/**
 * After a link worked. With nobody signed in the next thing is signing in; only
 * going back would show the opening pages, and "Get started" on them.
 */
function carryOn(navigation: NavigationProp<AccountLinkParamList>): void {
  const root = navigation.getParent<NavigationProp<RootStackParamList>>();
  if (root?.getState().routeNames.includes("AuthFlow")) {
    root.navigate("AuthFlow", { screen: "SignIn" });
  } else closeFlow(navigation);
}

/** Asks for another email. Never says whether the address has an account. */
function NewLinkForm({
  request,
}: {
  request: (email: string) => Promise<ActionResult>;
}): React.ReactElement {
  const [email, setEmail] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<ActionResult | null>(null);
  const problem = emailProblem(email);
  const submit = async (): Promise<void> => {
    setTried(true);
    if (problem || submitting) return;
    setSubmitting(true);
    setResult(await request(email.trim()));
    setSubmitting(false);
  };
  if (result?.ok) {
    return (
      <FormMessage>
        If that address has an account, a new link is on its way. Please check your spam folder too.
      </FormMessage>
    );
  }
  return (
    <>
      <GlassInput
        testID="email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        iconName="mail"
        keyboardType="email-address"
        autoComplete="email"
        errorText={tried ? (problem ?? result?.message) : undefined}
        accessibilityLabel="Email address"
        onSubmitEditing={() => void submit()}
      />
      <Button
        testID="new-link-button"
        label="Send a new link"
        fullWidth
        loading={submitting}
        onPress={() => void submit()}
      />
    </>
  );
}

function VerifyEmailRoute({ navigation, route }: Props<"VerifyEmail">): React.ReactElement {
  const { token, user_id: userId } = route.params ?? {};
  const [result, setResult] = React.useState<ActionResult | null>(token ? null : BROKEN_LINK);
  const [attempt, setAttempt] = React.useState(0);
  const lastTried = React.useRef<string | null>(null);

  React.useEffect(() => {
    // A link works once, so one attempt must never become two.
    const key = `${token}:${attempt}`;
    if (!token || lastTried.current === key) return;
    lastTried.current = key;
    setResult(null);
    void verifyEmail(token, userId).then(setResult);
  }, [attempt, token, userId]);

  return (
    <AuthForm
      testID="verify-email-screen"
      label="Email"
      headline={
        result === null
          ? "Checking your link"
          : result.ok
            ? "Your email is confirmed"
            : "That didn't work"
      }
      subtitle={
        result === null
          ? "This only takes a moment."
          : result.ok
            ? "Thank you. You can sign in now."
            : undefined
      }
      onCrisisSupport={() => openCrisisSupport(navigation)}
    >
      {result && !result.ok ? <FormMessage isError>{result.message}</FormMessage> : null}
      {result && !result.ok && result.linkIsDead ? (
        <NewLinkForm request={resendVerification} />
      ) : null}
      {result && !result.ok && !result.linkIsDead ? (
        <Button
          testID="try-again-button"
          label="Try again"
          fullWidth
          onPress={() => setAttempt((count) => count + 1)}
        />
      ) : null}
      {result ? (
        <Button
          testID="continue-button"
          label="Continue to Solace"
          variant={result.ok ? "primary" : "ghost"}
          fullWidth
          onPress={() => (result.ok ? carryOn(navigation) : closeFlow(navigation))}
        />
      ) : null}
    </AuthForm>
  );
}

function ResetPasswordRoute({
  navigation,
  route,
}: Props<"ResetPassword">): React.ReactElement {
  const token = route.params?.token;
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<ActionResult | null>(token ? null : BROKEN_LINK);

  if (result?.ok) {
    return (
      <AuthForm
        testID="password-changed-screen"
        label="Password"
        headline="Your password is changed"
        subtitle="You've been signed out everywhere. Sign in with the new one."
        onCrisisSupport={() => openCrisisSupport(navigation)}
      >
        <Button
          testID="continue-button"
          label="Continue to Solace"
          fullWidth
          onPress={() => carryOn(navigation)}
        />
      </AuthForm>
    );
  }
  if (result?.linkIsDead) {
    return (
      <AuthForm
        testID="reset-link-dead-screen"
        label="Password"
        headline="That didn't work"
        onBack={() => closeFlow(navigation)}
        onCrisisSupport={() => openCrisisSupport(navigation)}
      >
        <FormMessage isError>{result.message}</FormMessage>
        <NewLinkForm request={requestPasswordReset} />
      </AuthForm>
    );
  }
  return (
    <NewPasswordScreen
      loading={submitting}
      errorMessage={result?.message}
      onBack={() => closeFlow(navigation)}
      onCrisisSupport={() => openCrisisSupport(navigation)}
      onSubmit={async (password) => {
        if (!token) return;
        setSubmitting(true);
        setResult(await resetPassword(token, password));
        setSubmitting(false);
      }}
    />
  );
}

export function AccountLinkStack(): React.ReactElement {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="VerifyEmail" component={VerifyEmailRoute} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordRoute} />
    </Stack.Navigator>
  );
}
