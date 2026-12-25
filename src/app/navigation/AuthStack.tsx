/**
 * Auth Stack Navigator
 * @description Navigation stack for unauthenticated user flow.
 *
 * Sprint 4 (prototype v4.2): slimmed to the survivors:
 * Splash → LoadingProgress → QuoteSplash → WelcomeIntro → SignUp / SignIn →
 * ForgotPassword. Links in emails open in `AccountLinks`.
 */

import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NavigationProp } from "@react-navigation/native";
import type {
  AuthScreenProps,
  AuthStackParamList,
  RootStackParamList,
} from "../../shared/types/navigation";
import { isInstalled } from "../../shared/platform/isInstalled";
import { CrisisLink } from "../../shared/components/molecules/feedback/CrisisLink";
import { useTheme } from "../../shared/theme/useTheme";
import { useAuth } from "../AuthContext";

import { SplashScreen } from "../../features/auth/screens/SplashScreen";
import { LoadingProgressScreen } from "../../features/auth/screens/LoadingProgressScreen";
import { QuoteSplashScreen } from "../../features/auth/screens/QuoteSplashScreen";
import { WelcomeScreen } from "../../features/auth/screens/WelcomeScreen";
import { SignInScreen } from "../../features/auth/screens/SignInScreen";
import { validateSignIn } from "../../features/auth/screens/signInValidation";
import { ForgotPasswordScreen } from "../../features/auth/screens/ForgotPasswordScreen";
import { CheckInboxScreen, SignUpScreen } from "../../features/auth/screens/SignUpScreen";
import { requestPasswordReset, resendVerification } from "../accountActions";

const Stack = createNativeStackNavigator<AuthStackParamList>();

const DEFAULT_QUOTE = {
  author: "Maya Angelou",
  quote: "Every storm runs out of rain.",
};

const DEFAULT_SPLASH_DELAY = 2000;

const DEMO_NOTICE =
  "Demo mode. There are no accounts here: any email and password will work, and replies are scripted.";

const DEMO_SIGN_UP_NOTICE =
  "Demo mode. No account is created and no email is sent. Nothing you type here leaves this device.";

const SESSION_EXPIRED_NOTICE =
  "You've been signed out because your session ended. Please sign in again.";

/** The opening pages move on by themselves, but nobody has to wait for help. */
function Opening({
  children,
  navigation,
}: {
  children: React.ReactNode;
  navigation: Pick<NavigationProp<AuthStackParamList>, "getParent">;
}): React.ReactElement {
  return (
    <View style={styles.opening}>
      {children}
      <View style={styles.help}>
        <CrisisLink onPress={() => openCrisisSupport(navigation)} />
      </View>
    </View>
  );
}

function SplashRoute({ navigation }: AuthScreenProps<"Splash">): React.ReactElement {
  return (
    <Opening navigation={navigation}>
    <SplashScreen
      delay={DEFAULT_SPLASH_DELAY}
      onComplete={() => navigation.replace("LoadingProgress")}
    />
    </Opening>
  );
}

function LoadingProgressRoute({
  navigation,
}: AuthScreenProps<"LoadingProgress">): React.ReactElement {
  return (
    <Opening navigation={navigation}>
    <LoadingProgressScreen
      progress={100}
      onComplete={() => navigation.replace("QuoteSplash")}
    />
    </Opening>
  );
}

function QuoteSplashRoute({ navigation }: AuthScreenProps<"QuoteSplash">): React.ReactElement {
  return (
    <Opening navigation={navigation}>
    <QuoteSplashScreen
      author={DEFAULT_QUOTE.author}
      quote={DEFAULT_QUOTE.quote}
      onComplete={() => navigation.replace("WelcomeIntro")}
    />
    </Opening>
  );
}

function WelcomeIntroRoute({ navigation }: AuthScreenProps<"WelcomeIntro">): React.ReactElement {
  return (
    <WelcomeScreen
      onGetStarted={() => navigation.navigate("SignUp", undefined, { pop: true })}
      onSignIn={() => navigation.navigate("SignIn", undefined, { pop: true })}
      onCrisisSupport={() => openCrisisSupport(navigation)}
    />
  );
}

function openCrisisSupport(
  navigation: Pick<NavigationProp<AuthStackParamList>, "getParent">,
): void {
  navigation
    .getParent<NavigationProp<RootStackParamList>>()
    ?.navigate("CrisisModal", { screen: "CrisisSupport" });
}

/** Phones always stay signed in. In a browser it is asked: people share computers. */
const canChooseToKeep = (mode: string): { initially: boolean } | undefined =>
  Platform.OS === "web" && mode === "remote" ? { initially: isInstalled() } : undefined;

interface FormStatus {
  readonly text: string;
  readonly isError: boolean;
}

function ForgotPasswordRoute({
  navigation,
}: AuthScreenProps<"ForgotPassword">): React.ReactElement {
  const [submitting, setSubmitting] = React.useState(false);
  const [message, setMessage] = React.useState<FormStatus>();
  return (
    <ForgotPasswordScreen
      loading={submitting}
      message={message}
      onBack={() => navigation.navigate("SignIn", undefined, { pop: true })}
      onCrisisSupport={() => openCrisisSupport(navigation)}
      onSubmit={async (email) => {
        setSubmitting(true);
        const result = await requestPasswordReset(email);
        setSubmitting(false);
        setMessage(
          result.ok
            ? {
                isError: false,
                // Not "sent": that would tell anyone who has an account.
                text: "If that address has an account, a link is on its way. It works for 30 minutes.",
              }
            : { isError: true, text: result.message },
        );
      }}
    />
  );
}

function CheckInbox({
  email,
  navigation,
  onBack,
  onSignIn,
}: {
  email: string;
  navigation: Pick<NavigationProp<AuthStackParamList>, "getParent">;
  onBack: () => void;
  onSignIn: () => void;
}): React.ReactElement {
  const [submitting, setSubmitting] = React.useState(false);
  const [message, setMessage] = React.useState<FormStatus>();
  return (
    <CheckInboxScreen
      email={email}
      loading={submitting}
      message={message}
      onBack={onBack}
      onSignIn={onSignIn}
      onCrisisSupport={() => openCrisisSupport(navigation)}
      onResend={async () => {
        setSubmitting(true);
        const result = await resendVerification(email);
        setSubmitting(false);
        setMessage(
          result.ok
            ? { isError: false, text: "If this address still needs confirming, another email is on its way." }
            : { isError: true, text: result.message },
        );
      }}
    />
  );
}

function SignUpRoute({ navigation }: AuthScreenProps<"SignUp">): React.ReactElement {
  const { signUp, mode } = useAuth();
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string>();
  // Kept here and not in the route: on the web, parameters end up in the
  // address bar and the browser's history.
  const [waitingFor, setWaitingFor] = React.useState<string>();

  if (waitingFor) {
    return (
      <CheckInbox
        email={waitingFor}
        navigation={navigation}
        onBack={() => setWaitingFor(undefined)}
        onSignIn={() => navigation.navigate("SignIn", undefined, { pop: true })}
      />
    );
  }
  return (
    <SignUpScreen
      loading={submitting}
      errorMessage={errorMessage}
      keepSignedIn={canChooseToKeep(mode)}
      notice={mode === "demo" ? DEMO_SIGN_UP_NOTICE : undefined}
      onBack={() => {
        if (navigation.canGoBack()) navigation.goBack();
        else navigation.replace("WelcomeIntro");
      }}
      onSignIn={() => navigation.navigate("SignIn", undefined, { pop: true })}
      onCrisisSupport={() => openCrisisSupport(navigation)}
      onSubmit={async (account) => {
        setErrorMessage(undefined);
        setSubmitting(true);
        const result = await signUp(account);
        // Signed in: RootNavigator replaces this screen.
        if (result.status === "signedIn") return;
        setSubmitting(false);
        if (result.status === "checkInbox") setWaitingFor(account.email);
        else setErrorMessage(result.message);
      }}
    />
  );
}

function SignInRoute({
  navigation,
}: AuthScreenProps<"SignIn">): React.ReactElement {
  const { signIn, mode, sessionExpired, sessionNotice } = useAuth();
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string>();
  const notice =
    mode === "demo"
      ? DEMO_NOTICE
      : sessionExpired
        ? SESSION_EXPIRED_NOTICE
        : (sessionNotice ?? undefined);
  const [waitingFor, setWaitingFor] = React.useState<string>();
  /** Refused for a reason that may be a missing confirmation. */
  const [refused, setRefused] = React.useState<string>();

  if (waitingFor) {
    return (
      <CheckInbox
        email={waitingFor}
        navigation={navigation}
        onBack={() => setWaitingFor(undefined)}
        onSignIn={() => setWaitingFor(undefined)}
      />
    );
  }
  return (
    <SignInScreen
      loading={submitting}
      errorMessage={errorMessage}
      notice={notice}
      onCrisisSupport={() => openCrisisSupport(navigation)}
      onBack={() => {
        // First route after an expired session, so there may be no history.
        if (navigation.canGoBack()) navigation.goBack();
        else navigation.replace("WelcomeIntro");
      }}
      keepSignedIn={canChooseToKeep(mode)}
      onSignIn={async (email, password, keep) => {
        // The adapter owns the auth-state transition, so it re-checks the
        // credentials rather than trusting the screen. Before Phase 1 this
        // discarded both arguments and called signIn() unconditionally,
        // which authenticated anyone who tapped the CTA on a blank form.
        //
        // The guard also keeps a rejected form from ever reaching the network.
        if (!validateSignIn(email, password).isValid) {
          return;
        }
        setErrorMessage(undefined);
        setRefused(undefined);
        setSubmitting(true);
        const result = await signIn({ email, password, keep });
        // On success this route is unmounted by RootNavigator.
        if (result.ok) return;
        setSubmitting(false);
        if (result.mustConfirmEmail) setWaitingFor(email.trim());
        else {
          setErrorMessage(result.message);
          if (result.mayNeedConfirming) setRefused(email.trim());
        }
      }}
      onConfirmEmail={refused ? () => setWaitingFor(refused) : undefined}
      onForgotPassword={() => navigation.navigate("ForgotPassword")}
      onSignUp={() => navigation.navigate("SignUp", undefined, { pop: true })}
    />
  );
}

/**
 * AuthStack Navigator Component
 */
export function AuthStack(): React.ReactElement {
  const { sessionExpired, sessionNotice } = useAuth();
  const { colors } = useTheme();
  return (
    <Stack.Navigator
      initialRouteName={sessionExpired || sessionNotice ? "SignIn" : "Splash"}
      screenOptions={{
        headerShown: false,
        animation: "fade",
        gestureEnabled: false,
        contentStyle: {
          backgroundColor: colors.background.primary,
        },
      }}
    >
      <Stack.Screen
        name="Splash"
        component={SplashRoute}
        options={{ animation: "none" }}
      />
      <Stack.Screen
        name="LoadingProgress"
        component={LoadingProgressRoute}
        options={{ animation: "fade" }}
      />
      <Stack.Screen
        name="QuoteSplash"
        component={QuoteSplashRoute}
        options={{ animation: "fade" }}
      />
      <Stack.Screen
        name="WelcomeIntro"
        component={WelcomeIntroRoute}
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="SignIn"
        component={SignInRoute}
        options={{ animation: "slide_from_bottom" }}
      />
      <Stack.Screen
        name="SignUp"
        component={SignUpRoute}
        options={{ animation: "slide_from_bottom" }}
      />
      <Stack.Screen
        name="ForgotPassword"
        component={ForgotPasswordRoute}
        options={{ animation: "slide_from_right" }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  help: { alignItems: "center", bottom: 2, left: 0, position: "absolute", right: 0 },
  opening: { flex: 1 },
});
