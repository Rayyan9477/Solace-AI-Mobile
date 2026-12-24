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

import { AssessmentIntroScreen } from "../../features/assessment/screens/AssessmentIntroScreen";
import { AssessmentQuestionScreen } from "../../features/assessment/screens/AssessmentQuestionScreen";
import { AssessmentResultsScreen } from "../../features/assessment/screens/AssessmentResultsScreen";
import { calculateSolaceScore } from "../../features/assessment/utils/scoreCalculator";
import { useAuth } from "../AuthContext";
import type { AssessmentAnswers } from "../../features/assessment/utils/scoreCalculator";
import { useRepositories } from "../providers/RepositoryProvider";
import { useNavigation, type NavigationProp } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import { CrisisLink } from "../../shared/components/molecules/feedback/CrisisLink";
import { NameScreen } from "../../features/onboarding/screens/NameScreen";
import { ScreenSkeleton } from "./ScreenSkeleton";
import { GOALS_KEY } from "../../shared/content/goals";
import { PROFILE_KEYS } from "./useAccountProfile";
import { EmergencyContactScreen } from "../../features/crisis/screens/EmergencyContactScreen";
import { GoalsPickerScreen } from "../../features/onboarding/screens/GoalsPickerScreen";
import type { GoalId } from "../../features/onboarding/screens/GoalsPickerScreen";
import { ThemePickerScreen } from "../../features/onboarding/screens/ThemePickerScreen";
import { OnboardingCarouselScreen } from "../../features/onboarding/screens/OnboardingCarouselScreen";
import { colors } from "../../shared/theme";
import type { ThemeId } from "../../shared/theme/presets";
import { useTheme } from "../../shared/theme/useTheme";
import { useWriteFailureToast } from "../../shared/utils/useWriteFailureToast";
import type {
  OnboardingScreenProps,
  OnboardingStackParamList,
  RootStackParamList,
} from "../../shared/types/navigation";

const Stack = createNativeStackNavigator<OnboardingStackParamList>();

const TOTAL_ASSESSMENT_STEPS = 5;

const openCrisisSupport = (
  navigation: Pick<NavigationProp<OnboardingStackParamList>, "getParent">,
): void =>
  navigation
    .getParent<NavigationProp<RootStackParamList>>()
    ?.navigate("CrisisModal", { screen: "CrisisSupport" });

/**
 * One assessment question, plus the mapping from its own option vocabulary
 * into the scoring model's.
 *
 * That mapping is the point of this type. The questions and
 * {@link calculateSolaceScore} were written with different vocabularies — the
 * questions offer "good"/"stressed"/"weekly", the scorer expects
 * "happy"/"sad"/"often" — so simply forwarding the chosen option id would have
 * scored 0 for almost every answer even after the answers were threaded
 * through. Declaring `field` and `values` beside the options makes the two
 * impossible to drift apart.
 */
interface AssessmentQuestionConfig {
  readonly question: string;
  /** Which {@link AssessmentAnswers} field the chosen option fills. */
  readonly field: keyof AssessmentAnswers;
  readonly options: readonly { id: string; label: string }[];
  /** Option id → value written into `field`. */
  readonly values: Readonly<Record<string, string | number>>;
}

const ASSESSMENT_QUESTIONS: readonly AssessmentQuestionConfig[] = [
  {
    question: "What's your primary concern right now?",
    // Captured for later personalisation, not scored: "what brings you here"
    // routes content, it does not measure severity.
    field: "primaryConcern",
    options: [
      { id: "anxiety", label: "Anxiety" },
      { id: "low-mood", label: "Low mood" },
      { id: "sleep", label: "Sleep difficulties" },
      { id: "focus", label: "Focus and clarity" },
    ],
    values: {
      anxiety: "anxiety",
      "low-mood": "low-mood",
      sleep: "sleep",
      focus: "focus",
    },
  },
  {
    question: "How have you been feeling lately?",
    field: "moodLevel",
    options: [
      { id: "good", label: "Mostly good" },
      { id: "neutral", label: "Neutral" },
      { id: "stressed", label: "Stressed" },
      { id: "low", label: "Low mood" },
    ],
    values: {
      good: "happy",
      neutral: "neutral",
      stressed: "sad",
      low: "depressed",
    },
  },
  {
    question: "How would you describe your current mental state?",
    // Mapped onto the scorer's existing sadness-frequency weights rather than
    // inventing new ones. The mapping itself is a clinical judgement and is
    // on the list for the licensed-clinician review.
    field: "sadnessFrequency",
    options: [
      { id: "steady", label: "Mostly steady" },
      { id: "mixed", label: "Mixed throughout the day" },
      { id: "low", label: "Mostly low" },
    ],
    values: { steady: "rarely", mixed: "sometimes", low: "often" },
  },
  {
    question: "How often have you felt overwhelmed in the last two weeks?",
    field: "stressLevel",
    options: [
      { id: "rare", label: "Rarely" },
      { id: "sometimes", label: "Sometimes" },
      { id: "often", label: "Often" },
      { id: "daily", label: "Nearly every day" },
    ],
    values: { rare: 2, sometimes: 3, often: 4, daily: 5 },
  },
  {
    question: "How often do you exercise?",
    field: "exerciseFrequency",
    options: [
      { id: "daily", label: "Daily" },
      { id: "weekly", label: "A few times a week" },
      { id: "rarely", label: "Rarely" },
      { id: "never", label: "Never" },
    ],
    values: {
      daily: "daily",
      weekly: "often",
      rarely: "rarely",
      never: "never",
    },
  },
];

/** Chosen option id per 1-based question step. */
type AssessmentSelections = Readonly<Record<number, string>>;

/**
 * Translate the user's option choices into the scorer's answer shape.
 *
 * @param selections - option id per 1-based step
 * @returns answers ready for {@link calculateSolaceScore}
 */
function answersFrom(selections: AssessmentSelections): AssessmentAnswers {
  const answers: Record<string, string | number> = {};
  ASSESSMENT_QUESTIONS.forEach((config, index) => {
    const chosen = selections[index + 1];
    if (chosen === undefined) return;
    const value = config.values[chosen];
    if (value === undefined) return;
    answers[config.field] = value;
  });
  return answers as AssessmentAnswers;
}

/** Other answers can raise the total, but not make this any less true. */
const soundsLow = ({ moodLevel, sadnessFrequency, stressLevel }: AssessmentAnswers): boolean =>
  moodLevel === "sad" ||
  moodLevel === "depressed" ||
  sadnessFrequency === "often" ||
  sadnessFrequency === "always" ||
  stressLevel === 5;

interface AssessmentState {
  readonly selections: AssessmentSelections;
  readonly select: (step: number, optionId: string) => void;
}

/**
 * Holds the assessment answers for the length of the flow.
 *
 * Each question is its own screen, so the choices have to live above them.
 * They previously lived nowhere at all: the adapter dropped the `answerId`
 * that `AssessmentQuestionScreen` handed it and scored `{}` every time.
 */
const AssessmentContext = React.createContext<AssessmentState | null>(null);

function useAssessment(): AssessmentState {
  const ctx = React.useContext(AssessmentContext);
  if (!ctx) {
    throw new Error("useAssessment must be used inside OnboardingStack");
  }
  return ctx;
}

function AssessmentProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [selections, setSelections] = useState<AssessmentSelections>({});
  const select = useCallback((step: number, optionId: string) => {
    setSelections((prev) => ({ ...prev, [step]: optionId }));
  }, []);
  const value = React.useMemo(
    () => ({ selections, select }),
    [selections, select],
  );
  return (
    <AssessmentContext.Provider value={value}>
      {children}
    </AssessmentContext.Provider>
  );
}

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

function AssessmentIntroRoute({
  navigation,
}: OnboardingScreenProps<"AssessmentIntro">): React.ReactElement {
  const { signOut } = useAuth();
  return (
    <AssessmentIntroScreen
      onBack={() => {
        // The first step for someone whose account already has a name.
        if (navigation.canGoBack()) navigation.goBack();
        else signOut();
      }}
      onSkip={() => navigation.navigate("GoalsPicker")}
      onStart={() =>
        navigation.navigate("AssessmentQuestion", {
          currentStep: 1,
          totalSteps: TOTAL_ASSESSMENT_STEPS,
        })
      }
    />
  );
}

function AssessmentQuestionRoute({
  navigation,
  route,
}: OnboardingScreenProps<"AssessmentQuestion">): React.ReactElement {
  const { currentStep, totalSteps } = route.params;
  const idx = Math.max(
    0,
    Math.min(currentStep - 1, ASSESSMENT_QUESTIONS.length - 1),
  );
  const config = ASSESSMENT_QUESTIONS[idx];
  const { selections, select } = useAssessment();
  // After a reload the earlier answers are gone, and a score from the rest
  // would be wrong.
  const hasLostAnswers = currentStep > 1 && Object.keys(selections).length === 0;
  React.useEffect(() => {
    if (hasLostAnswers) navigation.replace("AssessmentIntro");
  }, [hasLostAnswers, navigation]);

  return (
    <AssessmentQuestionScreen
      currentStep={currentStep}
      totalSteps={totalSteps}
      question={config.question}
      options={config.options as { id: string; label: string }[]}
      selectedId={selections[currentStep]}
      onBack={() => navigation.goBack()}
      onContinue={(answerId) => {
        // `select` lands on the next render, so merge here — the final step
        // scores immediately and would otherwise miss the last answer.
        const chosen = answerId ?? selections[currentStep];
        if (chosen !== undefined) select(currentStep, chosen);
        const merged =
          chosen === undefined
            ? selections
            : { ...selections, [currentStep]: chosen };

        if (currentStep >= totalSteps) {
          // The score is worked out again there. In the address it would end
          // up in the browser's history.
          navigation.replace("AssessmentResults");
          return;
        }

        // `push`, not `navigate`: navigating to a route name already on the
        // stack updates its params instead of adding an entry, so all five
        // questions shared one entry and Back jumped straight out of the
        // questionnaire to the intro.
        navigation.push("AssessmentQuestion", {
          currentStep: currentStep + 1,
          totalSteps,
        });
      }}
    />
  );
}

function AssessmentResultsRoute({
  navigation,
}: OnboardingScreenProps<"AssessmentResults">): React.ReactElement {
  const { settings, isReady } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const { selections } = useAssessment();

  // One source of truth: score, breakdown and recommendations all come from
  // the same answers. Previously the score came from a route param while the
  // breakdown and recommendations came from `calculateSolaceScore({})`, so a
  // high scorer was still shown the base breakdown and the "unstable" advice.
  const answers = answersFrom(selections);
  const result = calculateSolaceScore(answers);
  // Not after a reload: the answers are gone, and the score is saved already.
  const answered = Object.keys(selections).length > 0;
  const { score } = result;
  const category =
    score >= 70 ? "healthy" : score >= 40 ? "unstable" : "critical";

  // Sprint 11: persist the score the moment we render the results so the
  // value survives an app restart. Phase 1.6: a rejected write no longer
  // vanishes — Home reads this key back for its score tile, so losing it
  // silently means the user's assessment result quietly disappears at the
  // next launch with nothing to explain it.
  React.useEffect(() => {
    if (!answered) navigation.replace("GoalsPicker");
  }, [answered, navigation]);
  React.useEffect(() => {
    if (!isReady || !answered) return;
    void settings
      .set({ key: "solaceScore", value: String(score) })
      .catch((error: unknown) => {
        reportWriteFailure({
          operation: "settings.set",
          error,
          message:
            "We couldn't save your result. It's shown below, but it may not be here next time.",
          context: { key: "solaceScore" },
        });
      });
  }, [answered, isReady, reportWriteFailure, score, settings]);

  if (!answered) return <ScreenSkeleton testID="assessment-results-skeleton" />;

  return (
    <>
      <AssessmentResultsScreen
        score={score}
        category={category}
        breakdown={result.breakdown}
        recommendations={result.recommendations}
        onContinue={() => navigation.navigate("GoalsPicker")}
        onCrisisSupport={
          category === "critical" || soundsLow(answers)
            ? () => openCrisisSupport(navigation)
            : undefined
        }
      />
      {failureToast}
    </>
  );
}

function GoalsPickerRoute({
  navigation,
}: OnboardingScreenProps<"GoalsPicker">): React.ReactElement {
  const [selected, setSelected] = useState<GoalId[]>([]);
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
        stepLabel="Step 1 of 3"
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
        stepLabel="Step 2 of 3"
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
  const { user } = useAuth();
  const root = useNavigation<NavigationProp<RootStackParamList>>();
  return (
    <AssessmentProvider>
      <Stack.Navigator
        initialRouteName={user?.displayName ? "AssessmentIntro" : "Name"}
        screenOptions={{
          animation: "slide_from_right",
          contentStyle: {
            backgroundColor: colors.background.primary,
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
        <Stack.Screen name="AssessmentIntro" component={AssessmentIntroRoute} />
        <Stack.Screen
          name="AssessmentQuestion"
          component={AssessmentQuestionRoute}
        />
        <Stack.Screen
          name="AssessmentResults"
          component={AssessmentResultsRoute}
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
      <View style={styles.help}>
        <CrisisLink
          testID="onboarding-crisis-link"
          onPress={() => root.navigate("CrisisModal", { screen: "CrisisSupport" })}
        />
      </View>
    </AssessmentProvider>
  );
}

const styles = StyleSheet.create({
  help: { backgroundColor: colors.background.primary, paddingBottom: 8 },
});
