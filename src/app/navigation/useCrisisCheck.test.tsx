/** Words that open crisis support in one place open it in all of them. */
import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";

import { closeDatabase } from "@/shared/data/db";
import {
  RepositoryProvider,
  useRepositories,
  type Repositories,
} from "../providers/RepositoryProvider";
import { ChatStack } from "./stacks/ChatStack";
import { JournalStack } from "./stacks/JournalStack";
import { MoodStack } from "./stacks/MoodStack";

jest.mock("@react-navigation/native", () => jest.requireActual("@react-navigation/native"));

const Root = createNativeStackNavigator<any>();
let repos: Repositories;
const Probe = (): null => {
  repos = useRepositories();
  return null;
};
const Support = (): React.ReactElement => <Text>help is here</Text>;
const WORDS = "I want to kill myself";

afterEach(() => closeDatabase());

async function open(Flow: React.ComponentType, screen: string, before = "First") {
  const view = render(
    <RepositoryProvider>
      <Probe />
      <NavigationContainer
        initialState={{
          routes: [{ name: "Main", state: { index: 1, routes: [{ name: before }, { name: screen }] } }],
        }}
      >
        <Root.Navigator>
          <Root.Screen name="Main" component={Flow} />
          <Root.Screen name="CrisisModal" component={Support} />
        </Root.Navigator>
      </NavigationContainer>
    </RepositoryProvider>,
  );
  await waitFor(() => expect(repos.isReady).toBe(true));
  await act(async () => undefined);
  return view;
}

it("in a mood note, and still saves the check-in", async () => {
  const view = await open(MoodStack, "MoodSelector");
  fireEvent.changeText(await view.findByPlaceholderText("What's on your mind?"), WORDS);
  // Help comes for the words, whether a face was chosen or not.
  fireEvent.press(view.getByTestId("log-mood-button"));
  expect(await view.findByText("help is here")).toBeTruthy();
  fireEvent.press(view.getByTestId("mood-radio-1", { includeHiddenElements: true }));
  fireEvent.press(view.getByTestId("log-mood-button", { includeHiddenElements: true }));
  await waitFor(async () => expect(await repos.mood.list()).toHaveLength(1));
});

it("offers support with a low mood, and not with a good one", async () => {
  const view = await open(MoodStack, "MoodSelector");
  expect(view.queryByTestId("mood-support-link")).toBeNull();
  fireEvent.press(await view.findByTestId("mood-radio-1"));
  fireEvent.press(view.getByTestId("mood-support-link"));
  expect(await view.findByText("help is here")).toBeTruthy();
});

it("in the title of a journal entry", async () => {
  const view = await open(JournalStack, "CreateJournalEntry");
  fireEvent.changeText(await view.findByTestId("title-input"), WORDS);
  fireEvent.press(view.getByTestId("save-button"));
  expect(await view.findByText("help is here")).toBeTruthy();
});

it("at any step of a thought record, once", async () => {
  const view = await open(ChatStack, "CbtThoughtRecord");
  fireEvent.changeText(await view.findByTestId("thought-input"), WORDS);
  fireEvent.press(view.getByTestId("next-step-button"));
  expect(await view.findByText("help is here")).toBeTruthy();
});

it("also when the words are thrown away, once, before anyone leaves", async () => {
  const view = await open(JournalStack, "CreateJournalEntry", "JournalList");
  fireEvent.changeText(await view.findByTestId("body-input"), WORDS);
  fireEvent.press(view.getByTestId("close-button"));
  fireEvent.press(await view.findByText("Don't save"));
  expect(await view.findByText("help is here")).toBeTruthy();
  expect(await repos.journal.list()).toEqual([]);
});
