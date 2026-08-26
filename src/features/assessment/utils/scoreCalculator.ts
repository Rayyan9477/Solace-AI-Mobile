/**
 * Solace score calculator — pure scoring for the onboarding assessment.
 *
 * This module is deliberately presentation-free. Until Phase 1 item 1.4 each
 * breakdown row carried a raw `color` hex (the pre-cosmic olive / brown-orange
 * / clinical-red trio) and `AssessmentResultsScreen` switched on those exact
 * strings to pick a bar gradient. When the palette moved to cosmic the sentinel
 * stopped matching, so every bar silently rendered one variant and a Mood of 20
 * looked identical to a Stress of 95.
 *
 * The calculator now emits a semantic {@link ScoreBand} and the screen owns the
 * band → cosmic-token mapping. No colour value may re-enter this file.
 */

export interface AssessmentAnswers {
  primaryConcern?: string;
  age?: number;
  gender?: string;
  moodLevel?: string;
  stressTriggers?: string[];
  mentalState?: string;
  sadnessFrequency?: string;
  hasMedications?: boolean;
  medicationDetails?: string;
  hasTherapist?: boolean;
  exerciseFrequency?: string;
  stressLevel?: number;
  otherSymptoms?: string[];
}

/**
 * How a 0-100 sub-score reads, independent of how it renders.
 *
 * `good` = holding steady · `warn` = worth attention · `bad` = needs support.
 * Consumers map this to their own design tokens; the calculator never does.
 */
export type ScoreBand = 'good' | 'warn' | 'bad';

/** A single dimension of the assessment result (mood, stress, lifestyle). */
export interface ScoreBreakdownRow {
  label: string;
  /** 0-100 for this dimension alone — not a share of the overall score. */
  score: number;
  band: ScoreBand;
}

export interface ScoreResult {
  score: number;
  category: 'healthy' | 'unstable' | 'critical';
  breakdown: ScoreBreakdownRow[];
  recommendations: string[];
}

/** At or above this a score reads as `good`. Shared with the overall category. */
const GOOD_THRESHOLD = 70;

/** At or above this (but below {@link GOOD_THRESHOLD}) a score reads as `warn`. */
const WARN_THRESHOLD = 40;

/**
 * Classify a 0-100 score into a semantic band.
 *
 * Both boundaries are inclusive at their lower edge: 70 → `good`, 40 → `warn`,
 * 39 → `bad`. The overall category uses the same cut points, so a row's band
 * and the headline above it speak the same language. Rows are scored
 * independently of the total, so a `good` row under a "needs attention"
 * headline is legitimate — one strong dimension does not lift the whole.
 */
function bandForScore(score: number): ScoreBand {
  if (score >= GOOD_THRESHOLD) return 'good';
  if (score >= WARN_THRESHOLD) return 'warn';
  return 'bad';
}

export function calculateSolaceScore(answers: AssessmentAnswers): ScoreResult {
  let totalScore = 50; // Base score

  // Mood adjustment
  const moodScores: Record<string, number> = {
    'overjoyed': 20, 'happy': 15, 'neutral': 0, 'sad': -15, 'depressed': -25
  };
  if (answers.moodLevel) totalScore += moodScores[answers.moodLevel] ?? 0;

  // Stress adjustment (1=low stress, 5=high stress)
  if (answers.stressLevel) totalScore -= (answers.stressLevel - 1) * 5;

  // Therapy positive factor
  if (answers.hasTherapist) totalScore += 5;

  // Exercise positive factor
  const exerciseScores: Record<string, number> = {
    'daily': 15, 'often': 10, 'sometimes': 5, 'rarely': -5, 'never': -10
  };
  if (answers.exerciseFrequency) totalScore += exerciseScores[answers.exerciseFrequency] ?? 0;

  // Sadness frequency
  const sadnessScores: Record<string, number> = {
    'never': 10, 'rarely': 5, 'sometimes': 0, 'often': -10, 'always': -20
  };
  if (answers.sadnessFrequency) totalScore += sadnessScores[answers.sadnessFrequency] ?? 0;

  // Symptoms penalty
  if (answers.otherSymptoms) totalScore -= answers.otherSymptoms.length * 3;

  // Clamp to 0-100
  totalScore = Math.max(0, Math.min(100, totalScore));

  // Determine category
  const category =
    totalScore >= GOOD_THRESHOLD
      ? 'healthy'
      : totalScore >= WARN_THRESHOLD
        ? 'unstable'
        : 'critical';

  // Build breakdown
  const moodScore = Math.max(0, Math.min(100, 50 + (moodScores[answers.moodLevel ?? 'neutral'] ?? 0) * 2));
  const stressScore = Math.max(0, Math.min(100, 100 - ((answers.stressLevel ?? 3) - 1) * 20));
  const lifestyleScore = Math.max(0, Math.min(100, 50 + (exerciseScores[answers.exerciseFrequency ?? 'sometimes'] ?? 0) * 2 + (answers.hasTherapist ? 10 : 0)));

  const breakdown: ScoreBreakdownRow[] = [
    { label: 'Mood & Emotions', score: moodScore, band: bandForScore(moodScore) },
    { label: 'Stress Management', score: stressScore, band: bandForScore(stressScore) },
    { label: 'Lifestyle & Support', score: lifestyleScore, band: bandForScore(lifestyleScore) },
  ];

  // Generate recommendations
  const recommendations: string[] = [];
  if (category === 'critical') {
    recommendations.push('Consider reaching out to a mental health professional');
    recommendations.push('Practice daily breathing exercises for stress relief');
    recommendations.push('Establish a consistent sleep routine');
  } else if (category === 'unstable') {
    recommendations.push('Try incorporating mindfulness into your daily routine');
    recommendations.push('Regular physical activity can improve your mood');
    recommendations.push('Consider journaling to track your emotional patterns');
  } else {
    recommendations.push('Keep up your great mental health habits');
    recommendations.push('Explore new mindfulness techniques to stay balanced');
    recommendations.push('Share your wellness strategies with the community');
  }

  return { score: totalScore, category, breakdown, recommendations };
}
