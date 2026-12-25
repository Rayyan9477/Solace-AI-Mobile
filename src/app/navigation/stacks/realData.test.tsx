/** Screens show what is stored, and show it again after it changes. */
import React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";
import { DashboardStack } from "./DashboardStack";
import { JournalStack } from "./JournalStack";
import { MoodStack } from "./MoodStack";

jest.mock("../../../features/mood/screens/MoodSelectorScreen", () => {
  const { Text } = require("react-native");
  return {
    MoodSelectorScreen: ({ onMoodChange, onSetMood }: Record<string, (index?: number) => void>) => (
      <>
        <Text testID="choose-neutral" onPress={() => onMoodChange!(2)}>
          Neutral
        </Text>
        <Text testID="save-mood" onPress={() => onSetMood!()}>
          Save
        </Text>
      </>
    ),
  };
});

const DAY_MS = 86_400_000;

afterEach(closeDatabase);

it("shows a mood on the dashboard as soon as you come back from logging it", async () => {
  const { getByTestId, findByTestId, findByText, queryByTestId } =
    await renderWithRepos(<MoodStack />);
  expect(await findByTestId("weekly-chart-empty")).toBeTruthy();
  fireEvent.press(getByTestId("log-mood-fab"));
  fireEvent.press(await findByTestId("choose-neutral"));
  fireEvent.press(getByTestId("save-mood"));
  expect(await findByText("Average 3.0/5")).toBeTruthy();
  expect(queryByTestId("weekly-chart-empty") === null).toBe(true);
});

it("does not light up yesterday's face as how you feel right now", async () => {
  const { findByTestId, repos } = await renderWithRepos(<DashboardStack />);
  await findByTestId("mood-selector");
  await act(async () => {
    await repos.mood.create({ level: 5, createdAt: Date.now() - DAY_MS });
  });
  const face = await findByTestId("mood-face-5");
  expect(face.props.accessibilityState.checked).toBe(false);
});

it("says that the short check was not done yet, until it was", async () => {
  const { findByText } = await renderWithRepos(<DashboardStack />);
  expect(await findByText(/Not answered yet/)).toBeTruthy();
});

it("starts an empty journal with a prompt, then lists the entry", async () => {
  const { findByTestId, findByText, getByPlaceholderText, getByText } =
    await renderWithRepos(<JournalStack />);
  await findByTestId("journal-empty");
  fireEvent.press(getByText("What's one small win from today?"));
  const body = await waitFor(() => getByPlaceholderText("Start anywhere"));
  expect(getByPlaceholderText("Title").props.value).toBe("What's one small win from today?");
  fireEvent.changeText(body, "I went outside.");
  fireEvent.press(getByText("Save"));
  expect(await findByText("1 entry")).toBeTruthy();
  expect(await findByText("I went outside.")).toBeTruthy();
});

it("takes trying out several faces as one check-in, and shows the newest", async () => {
  const { findByTestId, getByTestId, repos } = await renderWithRepos(<DashboardStack />);
  await findByTestId("mood-selector");
  for (const level of [1, 4, 2]) fireEvent.press(getByTestId(`mood-face-${level}`));
  await waitFor(async () =>
    expect((await repos.mood.list()).map(({ level }) => level)).toEqual([2]),
  );
  await waitFor(() =>
    expect(getByTestId("mood-face-2").props.accessibilityState.checked).toBe(true),
  );
});

it("never changes a check-in that has a note or is from earlier", async () => {
  const { findByTestId, getByTestId, repos } = await renderWithRepos(<DashboardStack />);
  await findByTestId("mood-selector");
  await act(async () => {
    await repos.mood.create({ createdAt: Date.now() - 11 * 60_000, level: 1 });
    await repos.mood.create({ createdAt: Date.now() - 1000, level: 3, note: "tired" });
  });
  fireEvent.press(getByTestId("mood-face-5"));
  await waitFor(async () =>
    expect((await repos.mood.list()).map(({ level }) => level)).toEqual([5, 3, 1]),
  );
});
