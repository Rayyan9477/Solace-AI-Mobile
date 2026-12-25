/**
 * SleepStack adapter tests.
 *
 * Sleep is the sharpest case of the Phase 1 truthfulness problem: the screen
 * fabricated a full night AND the adapter fabricated a week of history — for a
 * repository with **zero write call sites** anywhere in the app. Every user saw
 * the same invented sleep data.
 *
 * (`sleep.create()` gains its first caller in Phase 2.1, when SleepLogEntry is
 * routed. Until then the honest rendering is the empty state.)
 */

import React from "react";
import { fireEvent, waitFor } from "@testing-library/react-native";

import { SleepStack } from "./SleepStack";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";

describe("SleepStack — truthfulness with an empty repository", () => {
  afterEach(async () => {
    await closeDatabase();
  });

  it("renders the sleep empty state rather than a fabricated night", async () => {
    const { getByTestId, queryByTestId } = await renderWithRepos(
      <SleepStack />,
      { databaseName: "sleepstack_empty_hero.db" },
    );

    await waitFor(() => {
      expect(getByTestId("sleep-empty-state")).toBeTruthy();
    });
    expect(queryByTestId("duration-display")).toBeNull();
  });

  it("does not render a hypnogram for sleep that was never measured", async () => {
    const { getByTestId, queryByTestId } = await renderWithRepos(
      <SleepStack />,
      { databaseName: "sleepstack_empty_stages.db" },
    );

    await waitFor(() => {
      expect(getByTestId("sleep-empty-state")).toBeTruthy();
    });
    expect(queryByTestId("sleep-stages-card")).toBeNull();
  });

  it("does not manufacture a week of zero-hour history", async () => {
    const { getByTestId, queryByTestId } = await renderWithRepos(
      <SleepStack />,
      { databaseName: "sleepstack_empty_history.db" },
    );

    await waitFor(() => {
      expect(getByTestId("sleep-empty-state")).toBeTruthy();
    });
    expect(queryByTestId("weekly-history-card")).toBeNull();
  });

  it("shows the real night once one is logged", async () => {
    const seed = await renderWithRepos(<SleepStack />, {
      databaseName: "sleepstack_with_entry.db",
    });
    const bedtime = new Date("2026-07-26T23:00:00Z").getTime();
    await seed.repos.sleep.create({
      bedtime,
      wokeUp: bedtime + 7 * 60 * 60 * 1000,
      quality: 4,
      date: "2026-07-27",
    });
    seed.unmount();

    const { getByTestId } = await renderWithRepos(<SleepStack />, {
      databaseName: "sleepstack_with_entry.db",
    });

    await waitFor(() => {
      expect(getByTestId("duration-display")).toBeTruthy();
    });
    expect(getByTestId("duration-display").props.accessibilityLabel).toBe(
      "7 hours 0 minutes",
    );
  });
});

describe("SleepStack — logging a night", () => {
  it("saves a night, shows it, and corrects it instead of adding another", async () => {
    const { findByTestId, getByTestId, queryByTestId, repos } =
      await renderWithRepos(<SleepStack />, { databaseName: "sleepstack_log.db" });

    fireEvent.press(await findByTestId("log-sleep-button"));
    // How it was is only kept when someone says it.
    fireEvent.press(await findByTestId("save-button"));
    expect(await findByTestId("log-sleep-button")).toBeTruthy();
    expect(queryByTestId("quality-text")).toBeNull();
    expect((await repos.sleep.list())[0]?.quality).toBeUndefined();
    // Nothing measured any stages, so none are shown.
    expect(queryByTestId("sleep-stages-card")).toBeNull();

    fireEvent.press(getByTestId("log-sleep-button"));
    fireEvent.press(await findByTestId("feeling-chip-calm"));
    fireEvent.press(getByTestId("quality-okay"));
    fireEvent.press(getByTestId("save-button"));
    expect(await findByTestId("quality-text")).toBeTruthy();
    await waitFor(async () => {
      const nights = await repos.sleep.list();
      expect(nights.map((night) => night.feelings)).toEqual([["calm"]]);
    });
  });

  it("adds a night that was missed, and leaves the others alone", async () => {
    const { findByTestId, getByTestId, repos } = await renderWithRepos(<SleepStack />);
    fireEvent.press(await findByTestId("log-sleep-button"));
    fireEvent.press(await findByTestId("save-button"));
    fireEvent.press(await findByTestId("log-sleep-button"));
    fireEvent.press(await findByTestId("earlier-night-button"));
    fireEvent.press(getByTestId("feeling-chip-tired"));
    fireEvent.press(getByTestId("save-button"));
    await waitFor(async () => expect(await repos.sleep.list()).toHaveLength(2));
    const [last, before] = await repos.sleep.list();
    expect(last?.date > before!.date).toBe(true);
    expect(last?.feelings ?? []).toEqual([]);
    expect(before?.feelings).toEqual(["tired"]);
  });

  it("deletes a night after asking", async () => {
    const { findByTestId, findByText, getByTestId, queryByTestId, repos } =
      await renderWithRepos(<SleepStack />);
    fireEvent.press(await findByTestId("log-sleep-button"));
    await findByTestId("save-button");
    expect(queryByTestId("delete-night-button")).toBeNull();
    fireEvent.press(getByTestId("save-button"));
    fireEvent.press(await findByTestId("log-sleep-button"));
    fireEvent.press(await findByTestId("delete-night-button"));
    fireEvent.press(await findByText("Delete"));
    await waitFor(async () => expect(await repos.sleep.list()).toHaveLength(0));
  });

  it("keeps the form open when saving fails", async () => {
    const { findByTestId, repos } = await renderWithRepos(<SleepStack />, {
      databaseName: "sleepstack_fail.db",
    });
    jest.spyOn(repos.sleep, "create").mockRejectedValue(new Error("full"));
    fireEvent.press(await findByTestId("log-sleep-button"));
    fireEvent.press(await findByTestId("save-button"));
    expect(await findByTestId("write-failure-toast")).toBeTruthy();
    expect(await findByTestId("save-button")).toBeTruthy();
  });
});
