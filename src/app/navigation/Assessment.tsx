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
  calculateSolaceScore,
  type AssessmentAnswers,
} from "../../features/assessment/utils/scoreCalculator";
import type { AssessmentParamList } from "../../shared/types/navigation";
import { useWriteFailureToast } from "../../shared/utils/useWriteFailureToast";
import { useRepositories } from "../providers/RepositoryProvider";
import { ScreenSkeleton } from "./ScreenSkeleton";
import { useCrisisCheck } from "./useCrisisCheck";

type Props<Route extends keyof AssessmentParamList> = NativeStackScreenProps<
  AssessmentParamList,
  Route
>;

const CHECK_SCORE_KEY = "solaceScore";
/** When it was done last, in milliseconds. */
export const CHECKED_AT_KEY = "solaceScoreAt";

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

/** The same pages are part of two flows, and what is around them differs. */
type Go = (navigation: NavigationProp<ParamListBase>) => void;

interface AssessmentState {
  readonly selections: AssessmentSelections;
  readonly select: (step: number, optionId: string) => void;
  /** Back from the first page. */
  readonly onLeave: Go;
  /** After the result, or without one. */
  readonly onNext: Go;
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
}: Pick<AssessmentState, "onLeave" | "onNext"> & {
  children: React.ReactNode;
}): React.ReactElement {
  const [selections, setSelections] = useState<AssessmentSelections>({});
  const select = useCallback((step: number, optionId: string) => {
    setSelections((prev) => ({ ...prev, [step]: optionId }));
  }, []);
  const value = React.useMemo(
    () => ({ onLeave, onNext, select, selections }),
    [onLeave, onNext, select, selections],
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
        });
      }}
    />
  );
}

export function AssessmentResultsRoute({
  navigation,
}: Props<"AssessmentResults">): React.ReactElement {
  const { settings, isReady } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const { openSupport } = useCrisisCheck(navigation);
  const { onNext, selections } = useAssessment();

  // One source of truth: score, breakdown and recommendations all come from
  // the same answers. Previously the score came from a route param while the
  // breakdown and recommendations came from `calculateSolaceScore({})`, so a
  // high scorer was still shown the base breakdown and the "unstable" advice.
  const answers = answersFrom(selections);
  const result = calculateSolaceScore(answers);
  const isLow = soundsLow(answers);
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
    if (!answered) onNext(navigation);
    // Once: `onNext` leaves this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered]);
  React.useEffect(() => {
    if (!isReady || !answered) return;
    void Promise.all([
      settings.set({ key: CHECK_SCORE_KEY, value: String(score) }),
      settings.set({ key: CHECKED_AT_KEY, value: String(Date.now()) }),
    ])
      .catch((error: unknown) => {
        reportWriteFailure({
          operation: "settings.set",
          error,
          message:
            "We couldn't save your result. It's shown below, but it may not be here next time.",
          context: { key: CHECK_SCORE_KEY },
        });
      });
  }, [answered, isReady, reportWriteFailure, score, settings]);

  if (!answered) return <ScreenSkeleton testID="assessment-results-skeleton" />;

  return (
    <>
      <AssessmentResultsScreen
        // Someone who says they feel low is not told that they are doing okay.
        category={isLow ? "critical" : category}
        breakdown={result.breakdown}
        recommendations={result.recommendations}
        onContinue={() => onNext(navigation)}
        onCrisisSupport={
          category === "critical" || isLow ? openSupport : undefined
        }
      />
      {failureToast}
    </>
  );
}
