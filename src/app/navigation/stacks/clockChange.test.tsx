/**
 * The days on which clocks change. They only do in some zones, so this counts
 * in `npm run test:zones`; elsewhere it passes without having shown anything.
 */
import React from "react";
import { waitFor } from "@testing-library/react-native";

import { MoodStack } from "./MoodStack";
import { SleepStack } from "./SleepStack";
import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";
import { addDays } from "@/shared/utils/dates";

const at = (now: Date): void => {
  jest.useFakeTimers({ advanceTimers: true, now });
};
afterEach(async () => {
  jest.useRealTimers();
  await closeDatabase();
});

it("shows 7 nights as 7 nights, the week the clocks go forward", async () => {
  // New Zealand's clocks went forward on 27 September 2026.
  at(new Date(2026, 8, 29, 0, 30));
  const seeded = await renderWithRepos(<></>, { databaseName: "clock_sleep.db" });
  for (let back = 0; back < 9; back += 1) {
    const date = addDays("2026-09-29", -back);
    await seeded.repos.sleep.create({
      bedtime: new Date(`${addDays(date, -1)}T23:00:00`).getTime(),
      date,
      wokeUp: new Date(`${date}T07:00:00`).getTime(),
    });
  }
  seeded.unmount();
  const view = await renderWithRepos(<SleepStack />, {
    databaseName: "clock_sleep.db",
    navigationState: { index: 0, routes: [{ name: "SleepInsights" }] },
  });
  await waitFor(() => expect(view.getByTestId("nights-logged")).toBeTruthy());
  expect(JSON.stringify(view.getByTestId("nights-logged").props.children)).toContain("7");
});

it("keeps the past week in the mood chart on the day the clocks change at midnight", async () => {
  // Chile's clocks went from 00:00 straight to 01:00 on 6 September 2026.
  at(new Date(2026, 8, 6, 12));
  const seeded = await renderWithRepos(<></>, { databaseName: "clock_mood.db" });
  for (let back = 0; back < 7; back += 1) {
    await seeded.repos.mood.create({ createdAt: new Date(2026, 8, 6 - back, 12).getTime(), level: 4 });
  }
  seeded.unmount();
  const view = await renderWithRepos(<MoodStack />, { databaseName: "clock_mood.db" });
  await waitFor(() => expect(view.getByTestId("weekly-bar-chart")).toBeTruthy());
  const bars = JSON.stringify(
    view.getByTestId("weekly-chart-card").findAll((node: { props: { accessibilityLabel?: string } }) => Boolean(node.props.accessibilityLabel))
      .map((node: { props: { accessibilityLabel?: string } }) => node.props.accessibilityLabel),
  );
  expect((bars.match(/4/g) ?? []).length).toBeGreaterThanOrEqual(7);
});
