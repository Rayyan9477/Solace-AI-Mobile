/**
 * scoreCalculator Tests — Phase 1 item 1.4.
 *
 * `calculateSolaceScore` is a pure scoring function. It may describe how a
 * sub-score READS (a semantic band) but must never decide how it RENDERS: the
 * legacy `color: '#9AAD5C' | '#E8853A' | '#EF4444'` field coupled the scorer to
 * a palette that no longer exists, so every bar silently fell back to one
 * variant. These tests pin the band thresholds at the 70 / 40 boundaries and
 * guard against any colour literal creeping back into the returned breakdown.
 */

import {
  calculateSolaceScore,
  type AssessmentAnswers,
  type ScoreBand,
} from "./scoreCalculator";

/** Bands of every breakdown row, in declaration order (mood, stress, lifestyle). */
function bandsOf(answers: AssessmentAnswers): ScoreBand[] {
  return calculateSolaceScore(answers).breakdown.map((row) => row.band);
}

describe("calculateSolaceScore", () => {
  describe("breakdown bands", () => {
    it("labels every breakdown row with a semantic band", () => {
      const { breakdown } = calculateSolaceScore({});

      expect(breakdown).toHaveLength(3);
      breakdown.forEach((row) => {
        expect(["good", "warn", "bad"]).toContain(row.band);
      });
    });

    it("never returns a colour literal in the breakdown", () => {
      const { breakdown } = calculateSolaceScore({
        moodLevel: "depressed",
        stressLevel: 5,
        exerciseFrequency: "never",
      });

      expect(JSON.stringify(breakdown)).not.toMatch(/#[0-9a-f]{3,8}/i);
      expect(JSON.stringify(breakdown)).not.toMatch(/rgba?\(/i);
      breakdown.forEach((row) => {
        expect(row).not.toHaveProperty("color");
      });
    });

    it("reports 'good' when every sub-score clears the upper threshold", () => {
      // happy → mood 80 · stress 1 → 100 · daily + therapist → lifestyle 90
      expect(
        bandsOf({
          moodLevel: "happy",
          stressLevel: 1,
          exerciseFrequency: "daily",
          hasTherapist: true,
        }),
      ).toEqual(["good", "good", "good"]);
    });

    it("reports 'warn' when every sub-score sits between the thresholds", () => {
      // neutral → mood 50 · stress 3 → 60 · sometimes → lifestyle 60
      expect(
        bandsOf({
          moodLevel: "neutral",
          stressLevel: 3,
          exerciseFrequency: "sometimes",
        }),
      ).toEqual(["warn", "warn", "warn"]);
    });

    it("reports 'bad' when every sub-score falls under the lower threshold", () => {
      // sad → mood 20 · stress 5 → 20 · never → lifestyle 30
      expect(
        bandsOf({
          moodLevel: "sad",
          stressLevel: 5,
          exerciseFrequency: "never",
        }),
      ).toEqual(["bad", "bad", "bad"]);
    });

    it("treats exactly 70 as 'good' and 60 as 'warn' (upper boundary inclusive)", () => {
      // `often` (+10 × 2) without a therapist lands lifestyle on exactly 70.
      const atBoundary = calculateSolaceScore({ exerciseFrequency: "often" })
        .breakdown[2];
      const below = calculateSolaceScore({ exerciseFrequency: "sometimes" })
        .breakdown[2];

      expect([atBoundary?.score, atBoundary?.band]).toEqual([70, "good"]);
      expect([below?.score, below?.band]).toEqual([60, "warn"]);
    });

    it("treats exactly 40 as 'warn' and 30 as 'bad' (lower boundary inclusive)", () => {
      // `rarely` (-5 × 2) lands lifestyle on exactly 40; `never` (-10 × 2) on 30.
      const atBoundary = calculateSolaceScore({ exerciseFrequency: "rarely" })
        .breakdown[2];
      const below = calculateSolaceScore({ exerciseFrequency: "never" })
        .breakdown[2];

      expect([atBoundary?.score, atBoundary?.band]).toEqual([40, "warn"]);
      expect([below?.score, below?.band]).toEqual([30, "bad"]);
    });

    it("bands the stress row on its own score, not the overall score", () => {
      // stressLevel 4 → stress row exactly 40 (warn) while mood stays 80 (good).
      const { breakdown } = calculateSolaceScore({
        moodLevel: "happy",
        stressLevel: 4,
      });

      expect(breakdown[0]).toMatchObject({
        label: "Mood & Emotions",
        score: 80,
        band: "good",
      });
      expect(breakdown[1]).toMatchObject({
        label: "Stress Management",
        score: 40,
        band: "warn",
      });
    });
  });

  describe("overall score", () => {
    it("returns the neutral base score for an empty assessment", () => {
      const result = calculateSolaceScore({});

      expect(result.score).toBe(50);
      expect(result.category).toBe("unstable");
    });

    it("clamps the score to 0-100", () => {
      const floor = calculateSolaceScore({
        moodLevel: "depressed",
        stressLevel: 5,
        exerciseFrequency: "never",
        sadnessFrequency: "always",
        otherSymptoms: ["a", "b", "c", "d", "e"],
      });
      const ceiling = calculateSolaceScore({
        moodLevel: "overjoyed",
        stressLevel: 1,
        exerciseFrequency: "daily",
        sadnessFrequency: "never",
        hasTherapist: true,
      });

      expect(floor.score).toBe(0);
      expect(floor.category).toBe("critical");
      expect(ceiling.score).toBe(100);
      expect(ceiling.category).toBe("healthy");
    });
  });

  describe("recommendations", () => {
    it("returns three recommendations tuned to the category", () => {
      const critical = calculateSolaceScore({
        moodLevel: "depressed",
        stressLevel: 5,
        exerciseFrequency: "never",
      });

      expect(critical.category).toBe("critical");
      expect(critical.recommendations).toHaveLength(3);
      expect(critical.recommendations[0]).toMatch(/mental health professional/i);
    });
  });
});
