/**
 * Onboarding Stack Navigator
 * @description Navigation stack for first-time user onboarding flow.
 *
 *   Name (only when the account does not say)
 *     → AssessmentIntro → AssessmentQuestion ×5 → AssessmentResults
 *       → GoalsPicker → ThemePicker → ProfileEmergencyContact
 *         → OnboardingCarousel → completeOnboarding() → MainFlow
 *
 * Every step can be skipped, and what is answered is kept on the device. The
 * notification and Face ID steps come back when those features exist.
 *
 * Adapter components own local state per the Sprint 6 stack-adapter pattern.
 */

import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React, { useCallback, useState } from "react";

import { useAuth } from "../AuthContext";
import { useRepositories } from "../providers/RepositoryProvider";
import { useNavigation, type NavigationProp } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import { CrisisLink } from "../../shared/components/molecules/feedback/CrisisLink";
import { NameScreen } from "../../features/onboarding/screens/NameScreen";
import {
  AssessmentIntroRoute,
  AssessmentProvider,
  AssessmentQuestionRoute,
  AssessmentResultsRoute,
  useAssessment,
} from "./Assessment";
import { GOALS_KEY } from "../../shared/content/goals";
import { PROFILE_KEYS } from "./useAccountProfile";
import { EmergencyContactScreen } from "../../features/crisis/screens/EmergencyContactScreen";
import { GoalsPickerScreen } from "../../features/onboarding/screens/GoalsPickerScreen";
import type { GoalId } from "../../features/onboarding/screens/GoalsPickerScreen";
import { ThemePickerScreen } from "../../features/onboarding/screens/ThemePickerScreen";
import { OnboardingCarouselScreen } from "../../features/onboarding/screens/OnboardingCarouselScreen";
import type { ThemeId } from "../../shared/theme/presets";
import { useTheme } from "../../shared/theme/useTheme";
import { useWriteFailureToast } from "../../shared/utils/useWriteFailureToast";
import type {
  OnboardingScreenProps,
  OnboardingStackParamList,
  RootStackParamList,
} from "../../shared/types/navigation";

const Stack = createNativeStackNavigator<OnboardingStackParamList>();

/** What someone came for is most likely what they want to work on. */
const GOAL_FOR_CONCERN: Readonly<Record<string, GoalId>> = {
  anxiety: "anxiety",
  focus: "focus",
  "low-mood": "mood",
  sleep: "sleep",
};

/** Saves one answer, then moves on. A failure says so and offers the way on. */
function useSaveThen(): {
  saveThen: (setting: { key: string; value: string }, message: string, advance: () => void) => void;
  failureToast: React.ReactElement | null;
} {
  const { settings } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const saveThen = useCallback(
    (setting: { key: string; value: string }, message: string, advance: () => void): void => {
      void settings
        .set(setting)
        .then(advance)
        .catch((error: unknown) => {
          // Nobody should be stuck in onboarding over a preference.
          reportWriteFailure({
            action: { label: "Continue", onPress: advance },
            context: { key: setting.key },
            error,
            message,
            operation: "settings.set",
          });
        });
    },
    [reportWriteFailure, settings],
  );
  return { failureToast, saveThen };
}

function NameRoute({ navigation }: OnboardingScreenProps<"Name">): React.ReactElement {
  const { signUpName } = useAuth();
  const { saveThen, failureToast } = useSaveThen();
  const advance = (): void => navigation.navigate("AssessmentIntro");
  return (
    <>
      <NameScreen
        initialName={signUpName ?? ""}
        onContinue={(name) =>
          saveThen(
            { key: PROFILE_KEYS.name, value: name },
            "We couldn't save your name. You can add it later in Settings.",
            advance,
          )
        }
        onSkip={advance}
      />
      {failureToast}
    </>
  );
}

function GoalsPickerRoute({
  navigation,
}: OnboardingScreenProps<"GoalsPicker">): React.ReactElement {
  const concern = useAssessment().selections[1];
  const suggested = concern ? GOAL_FOR_CONCERN[concern] : undefined;
  const [selected, setSelected] = useState<GoalId[]>(suggested ? [suggested] : []);
  const { saveThen, failureToast } = useSaveThen();
  const advance = (): void => navigation.navigate("ThemePicker");
  return (
    <>
      <GoalsPickerScreen
        selectedGoals={selected}
        onGoalsChange={setSelected}
        onBack={() => navigation.goBack()}
        onSkip={advance}
        onContinue={() =>
          saveThen(
            { key: GOALS_KEY, value: JSON.stringify(selected) },
            "We couldn't save your goals. You can pick them again later in Settings.",
            advance,
          )
        }
        step={{ number: 1, total: 3 }}
      />
      {failureToast}
    </>
  );
}

function ThemePickerRoute({
  navigation,
}: OnboardingScreenProps<"ThemePicker">): React.ReactElement {
  const { id: currentThemeId, setTheme } = useTheme();
  const { saveThen, failureToast } = useSaveThen();

  const handleChange = useCallback(
    (id: ThemeId) => {
      void setTheme(id);
    },
    [setTheme],
  );
  const persistThenAdvance = (id: ThemeId): void =>
    saveThen(
      { key: "preferredTheme", value: id },
      "We couldn't save your theme. It's applied for now, but the next launch won't remember it.",
      () => navigation.navigate("ProfileEmergencyContact"),
    );

  return (
    <>
      <ThemePickerScreen
        selectedThemeId={currentThemeId}
        onThemeChange={handleChange}
        onBack={() => navigation.goBack()}
        onSkip={() => persistThenAdvance(currentThemeId)}
        onContinue={() => persistThenAdvance(currentThemeId)}
        onSystemDefault={() => {
          void setTheme("cosmic");
        }}
        step={{ number: 2, total: 3 }}
      />
      {failureToast}
    </>
  );
}

function EmergencyContactRoute({
  navigation,
}: OnboardingScreenProps<"ProfileEmergencyContact">): React.ReactElement {
  const advance = (): void => navigation.navigate("OnboardingCarousel");
  return <EmergencyContactScreen onSaved={advance} onSkip={advance} />;
}

function OnboardingCarouselRoute(): React.ReactElement {
  const { completeOnboarding } = useAuth();
  return (
    <OnboardingCarouselScreen
      onComplete={() => completeOnboarding()}
      onSkip={() => completeOnboarding()}
    />
  );
}

/** OnboardingStack Navigator Component */
export function OnboardingStack(): React.ReactElement {
  const { signOut, user } = useAuth();
  const { palette } = useTheme();
  const root = useNavigation<NavigationProp<RootStackParamList>>();
  return (
    <AssessmentProvider
      onLeave={(navigation) => {
        // The first step for someone whose account already has a name.
        if (navigation.canGoBack()) navigation.goBack();
        else void signOut();
      }}
      onNext={(navigation) => navigation.navigate("GoalsPicker")}
    >
      <Stack.Navigator
        initialRouteName={user?.displayName ? "AssessmentIntro" : "Name"}
        screenOptions={{
          animation: "slide_from_right",
          contentStyle: {
            backgroundColor: palette.midnight[950],
          },
          gestureEnabled: false,
          headerShown: false,
        }}
      >
        <Stack.Screen name="Name" component={NameRoute} />
        <Stack.Screen
          name="ProfileEmergencyContact"
          component={EmergencyContactRoute}
        />
        <Stack.Screen name="AssessmentIntro" component={AssessmentIntroRoute as never} />
        <Stack.Screen
          name="AssessmentQuestion"
          component={AssessmentQuestionRoute as never}
        />
        <Stack.Screen
          name="AssessmentResults"
          component={AssessmentResultsRoute as never}
          options={{ animation: "fade" }}
        />
        <Stack.Screen name="GoalsPicker" component={GoalsPickerRoute} />
        <Stack.Screen name="ThemePicker" component={ThemePickerRoute} />
        <Stack.Screen
          name="OnboardingCarousel"
          component={OnboardingCarouselRoute}
          options={{ animation: "fade" }}
        />
      </Stack.Navigator>
      {/* Below every step, so that none can be without it. */}
      <View style={[styles.help, { backgroundColor: palette.midnight[950] }]}>
        <CrisisLink
          testID="onboarding-crisis-link"
          onPress={() => root.navigate("CrisisModal", { screen: "CrisisSupport" })}
        />
      </View>
    </AssessmentProvider>
  );
}

const styles = StyleSheet.create({
  help: { paddingBottom: 8 },
});
