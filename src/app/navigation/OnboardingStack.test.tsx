/** The setting-up flow, driven as a person would: the answers count, and are kept. */

import React from "react";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { OnboardingStack } from "./OnboardingStack";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

/** Option ids to pick, in question order, for a "doing well" respondent. */
const HEALTHY_ANSWERS = ["focus", "good", "steady", "rare", "daily"];

/** Option ids for someone struggling on every axis. */
const STRUGGLING_ANSWERS = ["low-mood", "low", "low", "daily", "never"];

/**
 * Walk the assessment from the intro to the results screen, choosing
 * `answers[i]` at question i.
 *
 * @returns the rendered result, parked on AssessmentResults
 */
async function completeAssessment(
  answers: readonly string[],
  databaseName: string,
) {
  const view = await renderWithRepos(<OnboardingStack />, {
    databaseName,
    // Mount straight onto the assessment intro: the profile-details step this
    // stack opens on has nothing to do with scoring.
    navigationState: { index: 0, routes: [{ name: "AssessmentIntro" }] },
  });

  await waitFor(() => expect(view.getByTestId("begin-button")).toBeTruthy());
  fireEvent.press(view.getByTestId("begin-button"));

  for (const answer of answers) {
    await waitFor(() =>
      expect(view.getByTestId(`option-${answer}`)).toBeTruthy(),
    );
    fireEvent.press(view.getByTestId(`option-${answer}`));
    fireEvent.press(view.getByTestId("continue-button"));
  }

  await waitFor(() => expect(view.getByTestId("recommendations-section")).toBeTruthy());
  return view;
}

describe("OnboardingStack — what is said follows the answers", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  it("offers a person first to someone who is struggling, and not to someone who is fine", async () => {
    const low = await completeAssessment(STRUGGLING_ANSWERS, "struggling.db");
    expect(low.getByText("Talk to someone now")).toBeTruthy();
    expect(low.getByText(/You said you've been feeling low/)).toBeTruthy();
    low.unmount();
    await closeDatabase();
    const fine = await completeAssessment(HEALTHY_ANSWERS, "fine.db");
    expect(fine.queryByText("Talk to someone now")).toBeNull();
  });

  it("keeps the day it was answered, and no score", async () => {
    const view = await completeAssessment(HEALTHY_ANSWERS, "date.db");
    await waitFor(async () =>
      expect(Number(await view.repos.settings.getValue("solaceScoreAt"))).toBeGreaterThan(0),
    );
    expect(await view.repos.settings.getValue("solaceScore")).toBeNull();
  });

  it("deletes a score kept from before", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "old_score.db",
      navigationState: { index: 0, routes: [{ name: "AssessmentIntro" }] },
    });
    await view.repos.settings.set({ key: "solaceScore", value: "12" });
    fireEvent.press(await view.findByTestId("begin-button"));
    for (const answer of HEALTHY_ANSWERS) {
      fireEvent.press(await view.findByTestId(`option-${answer}`));
      fireEvent.press(view.getByTestId("continue-button"));
    }
    await waitFor(async () =>
      expect(await view.repos.settings.getValue("solaceScore")).toBeNull(),
    );
  });

  it("lets every question be skipped, and keeps no day for it", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "all_skipped.db",
      navigationState: { index: 0, routes: [{ name: "AssessmentIntro" }] },
    });
    fireEvent.press(await view.findByTestId("begin-button"));
    for (let step = 1; step <= 5; step += 1) {
      await view.findByLabelText(`Question ${step} of 5`);
      fireEvent.press(view.getByTestId("skip-link"));
    }
    await view.findByText("You skipped the questions, and that's fine.");
    expect(view.queryByText("Talk to someone now")).toBeNull();
    expect(await view.repos.settings.getValue("solaceScoreAt")).toBeNull();
  });

  it("keeps an answer selected when the user navigates back to it", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "onboarding_back.db",
      navigationState: { index: 0, routes: [{ name: "AssessmentIntro" }] },
    });

    await waitFor(() => expect(view.getByTestId("begin-button")).toBeTruthy());
    fireEvent.press(view.getByTestId("begin-button"));

    await waitFor(() => expect(view.getByTestId("option-anxiety")).toBeTruthy());
    fireEvent.press(view.getByTestId("option-anxiety"));
    fireEvent.press(view.getByTestId("continue-button"));

    await waitFor(() => expect(view.getByTestId("option-good")).toBeTruthy());
    fireEvent.press(view.getByTestId("back-button"));

    await waitFor(() => expect(view.getByTestId("option-anxiety")).toBeTruthy());
    // Assessment options are radios: the chosen answer is announced through
    // `accessibilityState.checked`, not the tab-only `selected` state.
    expect(
      view.getByTestId("option-anxiety").props.accessibilityState.checked,
    ).toBe(true);
  });
});

/**
 * Phase 1.6 — the two onboarding settings writes.
 *
 * Both used `.catch(() => undefined)`. The theme write is the one with teeth:
 * onboarding now advances only once the write lands, so the failure path has
 * to both say what happened and leave a way forward. A settings table that
 * cannot be written must not be able to trap someone inside onboarding over a
 * colour preference.
 */
describe("OnboardingStack — settings writes that fail", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await closeDatabase();
  });

  it("advances to the emergency contact once the theme write lands", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "onboarding_theme_ok.db",
      navigationState: { index: 0, routes: [{ name: "ThemePicker" }] },
    });

    await waitFor(() => expect(view.getByTestId("continue-button")).toBeTruthy());
    fireEvent.press(view.getByTestId("continue-button"));

    await waitFor(() =>
      expect(view.getByTestId("emergency-contact-screen")).toBeTruthy(),
    );
    expect(view.queryByTestId("write-failure-toast")).toBeNull();
  });

  it("surfaces a failure and stays put when the theme write rejects", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "onboarding_theme_fail.db",
      navigationState: { index: 0, routes: [{ name: "ThemePicker" }] },
    });

    await waitFor(() => expect(view.getByTestId("continue-button")).toBeTruthy());
    jest
      .spyOn(view.repos.settings, "set")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(view.getByTestId("continue-button"));

    await waitFor(() =>
      expect(view.getByTestId("write-failure-toast")).toBeTruthy(),
    );
    expect(view.queryByTestId("emergency-contact-screen")).toBeNull();
  });

  it("offers a way out of onboarding rather than trapping the user", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "onboarding_theme_escape.db",
      navigationState: { index: 0, routes: [{ name: "ThemePicker" }] },
    });

    await waitFor(() => expect(view.getByTestId("continue-button")).toBeTruthy());
    jest
      .spyOn(view.repos.settings, "set")
      .mockRejectedValue(new Error("database is locked"));

    fireEvent.press(view.getByTestId("continue-button"));

    await waitFor(() =>
      expect(view.getByTestId("write-failure-toast-action")).toBeTruthy(),
    );
    fireEvent.press(view.getByTestId("write-failure-toast-action"));

    await waitFor(() =>
      expect(view.getByTestId("emergency-contact-screen")).toBeTruthy(),
    );
  });

  it("surfaces a failure when the day of answering cannot be saved", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "onboarding_score_fail.db",
      navigationState: { index: 0, routes: [{ name: "AssessmentIntro" }] },
    });

    await waitFor(() => expect(view.getByTestId("begin-button")).toBeTruthy());
    jest
      .spyOn(view.repos.settings, "set")
      .mockRejectedValue(new Error("database is locked"));
    fireEvent.press(view.getByTestId("begin-button"));

    for (const answer of HEALTHY_ANSWERS) {
      await waitFor(() =>
        expect(view.getByTestId(`option-${answer}`)).toBeTruthy(),
      );
      fireEvent.press(view.getByTestId(`option-${answer}`));
      fireEvent.press(view.getByTestId("continue-button"));
    }

    await waitFor(() =>
      expect(view.getByTestId("write-failure-toast")).toBeTruthy(),
    );
  });
});

describe("OnboardingStack — what is asked is kept", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  it("saves the name without the spaces around it", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "onboarding_name.db",
    });
    await waitFor(() => expect(view.getByTestId("name-screen")).toBeTruthy());
    fireEvent.changeText(view.getByTestId("name-input"), " Sam ");
    fireEvent.press(view.getByTestId("continue-button"));
    await waitFor(() => expect(view.getByTestId("begin-button")).toBeTruthy());
    expect(await view.repos.settings.getValue("profile.name")).toBe("Sam");
  });

  it("saves the goals that were picked", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "onboarding_goals.db",
      navigationState: { index: 0, routes: [{ name: "GoalsPicker" }] },
    });
    await waitFor(() => expect(view.getByTestId("goal-tile-sleep")).toBeTruthy());
    fireEvent.press(view.getByTestId("goal-tile-sleep"));
    fireEvent.press(view.getByTestId("continue-button"));
    await waitFor(async () =>
      expect(await view.repos.settings.getValue("profile.goals")).toBe('["sleep"]'),
    );
  });

  it("lets the emergency contact be skipped", async () => {
    const view = await renderWithRepos(<OnboardingStack />, {
      databaseName: "onboarding_contact.db",
      navigationState: { index: 0, routes: [{ name: "ProfileEmergencyContact" }] },
    });
    await waitFor(() => expect(view.getByTestId("skip-button")).toBeTruthy());
    fireEvent.press(view.getByTestId("skip-button"));
    await waitFor(() =>
      expect(view.getByTestId("onboarding-carousel-screen")).toBeTruthy(),
    );
  });
});
