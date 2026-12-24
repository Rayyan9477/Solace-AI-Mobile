/**
 * The short check of how someone is doing: five questions and what they say.
 * Part of onboarding, and there to be done again whenever someone wants to.
 */
import React, { useCallback, useState } from "react";
import type { NavigationProp, ParamListBase } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { AssessmentIntroScreen } from "../../features/assessment/screens/AssessmentIntroScreen";
import { AssessmentQuestionScreen } from "../../features/assessment/screens/AssessmentQuestionScreen";
import { AssessmentResultsScreen } from "../../features/assessment/screens/AssessmentResultsScreen";
import {
  whatToSay,
  type NextStep,
  type Said,
} from "../../features/assessment/utils/whatToSay";
import type { AssessmentParamList } from "../../shared/types/navigation";
import { useWriteFailureToast } from "../../shared/utils/useWriteFailureToast";
import { useRepositories } from "../providers/RepositoryProvider";
import { ScreenSkeleton } from "./ScreenSkeleton";
import { useCrisisCheck } from "./useCrisisCheck";

type Props<Route extends keyof AssessmentParamList> = NativeStackScreenProps<
  AssessmentParamList,
  Route
>;

/** Where a score was kept until December 2026. Deleted when met. */
export const OLD_SCORE_KEY = "solaceScore";
/** When it was done last, in milliseconds. */
export const CHECKED_AT_KEY = "solaceScoreAt";

interface AssessmentQuestionConfig {
  readonly question: string;
  /** What the chosen option says something about. */
  readonly field: keyof Said;
  readonly options: readonly { id: string; label: string }[];
}

const ASSESSMENT_QUESTIONS: readonly AssessmentQuestionConfig[] = [
  {
    question: "What's your primary concern right now?",
    field: "concern",
    options: [
      { id: "anxiety", label: "Anxiety" },
      { id: "low-mood", label: "Low mood" },
      { id: "sleep", label: "Sleep difficulties" },
      { id: "focus", label: "Focus and clarity" },
    ],
  },
  {
    question: "How have you been feeling lately?",
    field: "mood",
    options: [
      { id: "good", label: "Mostly good" },
      { id: "neutral", label: "Neutral" },
      { id: "stressed", label: "Stressed" },
      { id: "low", label: "Low mood" },
    ],
  },
  {
    question: "How would you describe your current mental state?",
    field: "state",
    options: [
      { id: "steady", label: "Mostly steady" },
      { id: "mixed", label: "Mixed throughout the day" },
      { id: "low", label: "Mostly low" },
    ],
  },
  {
    question: "How often have you felt overwhelmed in the last two weeks?",
    field: "overwhelmed",
    options: [
      { id: "rare", label: "Rarely" },
      { id: "sometimes", label: "Sometimes" },
      { id: "often", label: "Often" },
      { id: "daily", label: "Nearly every day" },
    ],
  },
  {
    question: "How often do you exercise?",
    field: "exercise",
    options: [
      { id: "daily", label: "Daily" },
      { id: "weekly", label: "A few times a week" },
      { id: "rarely", label: "Rarely" },
      { id: "never", label: "Never" },
    ],
  },
];

/** Chosen option id per 1-based question step, empty where it was skipped. */
type AssessmentSelections = Readonly<Record<number, string>>;

const saidBy = (selections: AssessmentSelections): Said =>
  Object.fromEntries(
    ASSESSMENT_QUESTIONS.map(({ field }, index) => [field, selections[index + 1] || undefined]),
  );

/** The same pages are part of two flows, and what is around them differs. */
type Go = (navigation: NavigationProp<ParamListBase>) => void;

interface AssessmentState {
  readonly selections: AssessmentSelections;
  readonly select: (step: number, optionId: string) => void;
  /** Back from the first page. */
  readonly onLeave: Go;
  /** After the result, or without one. */
  readonly onNext: Go;
  /** Goes where a suggestion says. Left out while setting up. */
  readonly onStep?: (navigation: NavigationProp<ParamListBase>, step: NextStep) => void;
}

/**
 * Holds the assessment answers for the length of the flow.
 *
 * Each question is its own screen, so the choices have to live above them.
 * They previously lived nowhere at all: the adapter dropped the `answerId`
 * that `AssessmentQuestionScreen` handed it and scored `{}` every time.
 */
const AssessmentContext = React.createContext<AssessmentState | null>(null);

export function useAssessment(): AssessmentState {
  const ctx = React.useContext(AssessmentContext);
  if (!ctx) {
    throw new Error("useAssessment must be used inside AssessmentProvider");
  }
  return ctx;
}

export function AssessmentProvider({
  children,
  onLeave,
  onNext,
  onStep,
}: Pick<AssessmentState, "onLeave" | "onNext" | "onStep"> & {
  children: React.ReactNode;
}): React.ReactElement {
  const [selections, setSelections] = useState<AssessmentSelections>({});
  const select = useCallback((step: number, optionId: string) => {
    setSelections((prev) => ({ ...prev, [step]: optionId }));
  }, []);
  const value = React.useMemo(
    () => ({ onLeave, onNext, onStep, select, selections }),
    [onLeave, onNext, onStep, select, selections],
  );
  return (
    <AssessmentContext.Provider value={value}>
      {children}
    </AssessmentContext.Provider>
  );
}

export function AssessmentIntroRoute({
  navigation,
}: Props<"AssessmentIntro">): React.ReactElement {
  const { onLeave, onNext } = useAssessment();
  return (
    <AssessmentIntroScreen
      onBack={() => onLeave(navigation)}
      onSkip={() => onNext(navigation)}
      onStart={() =>
        navigation.navigate("AssessmentQuestion", {
          currentStep: 1,
        })
      }
    />
  );
}

export function AssessmentQuestionRoute({
  navigation,
  route,
}: Props<"AssessmentQuestion">): React.ReactElement {
  // From the address it comes as text, and can be anything.
  const asked = Math.trunc(Number(route.params?.currentStep));
  const totalSteps = ASSESSMENT_QUESTIONS.length;
  const currentStep = Math.min(Math.max(asked || 1, 1), totalSteps);
  const config = ASSESSMENT_QUESTIONS[currentStep - 1]!;
  const { selections, select } = useAssessment();
  // After a reload the earlier answers are gone, and a score from the rest
  // would be wrong.
  const hasLostAnswers = currentStep > 1 && Object.keys(selections).length === 0;
  React.useEffect(() => {
    if (hasLostAnswers) navigation.replace("AssessmentIntro");
  }, [hasLostAnswers, navigation]);

  // An empty choice is a question skipped, and still a step taken.
  const goOn = (chosen: string): void => {
    select(currentStep, chosen);
    if (currentStep >= totalSteps) {
      // What is said is worked out there. In the address the answers would end
      // up in the browser's history.
      navigation.replace("AssessmentResults");
      return;
    }
    // `push`, not `navigate`: navigating to a route name already on the stack
    // updates its params instead of adding an entry, and Back would jump
    // straight out of the questions.
    navigation.push("AssessmentQuestion", { currentStep: currentStep + 1 });
  };

  return (
    <AssessmentQuestionScreen
      currentStep={currentStep}
      totalSteps={totalSteps}
      question={config.question}
      options={config.options as { id: string; label: string }[]}
      selectedId={selections[currentStep] || undefined}
      onBack={() => navigation.goBack()}
      onSkip={() => goOn("")}
      onContinue={(answerId) => goOn(answerId ?? "")}
    />
  );
}

export function AssessmentResultsRoute({
  navigation,
}: Props<"AssessmentResults">): React.ReactElement {
  const { settings, isReady } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const { openSupport } = useCrisisCheck(navigation);
  const { onNext, onStep, selections } = useAssessment();

  // Not after a reload: the answers are gone.
  const hasAnswers = Object.keys(selections).length > 0;
  const hasSaidSomething = Object.values(selections).some(Boolean);
  const { needsSomeone, steps, summary } = whatToSay(saidBy(selections));

  React.useEffect(() => {
    if (!hasAnswers) onNext(navigation);
    // Once: `onNext` leaves this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAnswers]);
  React.useEffect(() => {
    if (!isReady || !hasSaidSomething) return;
    void Promise.all([
      settings.set({ key: CHECKED_AT_KEY, value: String(Date.now()) }),
      settings.delete(OLD_SCORE_KEY),
    ]).catch((error: unknown) => {
      reportWriteFailure({
        operation: "settings.set",
        error,
        message:
          "We couldn't save that you answered. What may help is shown below all the same.",
        context: { key: CHECKED_AT_KEY },
      });
    });
  }, [hasSaidSomething, isReady, reportWriteFailure, settings]);

  if (!hasAnswers) return <ScreenSkeleton testID="assessment-results-skeleton" />;

  return (
    <>
      <AssessmentResultsScreen
        summary={summary}
        steps={steps.map((step) => ({
          ...step,
          onPress:
            onStep && step.kind !== "someone" ? () => onStep(navigation, step) : undefined,
        }))}
        onContinue={() => onNext(navigation)}
        onCrisisSupport={needsSomeone ? openSupport : undefined}
      />
      {failureToast}
    </>
  );
}
