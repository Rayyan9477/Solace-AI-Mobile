import React from "react";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";

import { closeDatabase } from "@/shared/data/db";
import {
  RepositoryProvider,
  useRepositories,
  type Repositories,
} from "../../providers/RepositoryProvider";
import { ThoughtRecordRoute } from "./ThoughtRecords";

jest.mock("@react-navigation/native", () => jest.requireActual("@react-navigation/native"));

const Stack = createNativeStackNavigator<any>();
const navigation = createNavigationContainerRef<any>();
let repos: Repositories;
const Page = ({ name }: { name: string }): React.ReactElement => {
  repos = useRepositories();
  return <Text>{name}</Text>;
};

afterEach(() => closeDatabase());

async function openRecord() {
  const view = render(
    <RepositoryProvider databaseName="thoughts.db">
      <NavigationContainer ref={navigation}>
        <Stack.Navigator>
          <Stack.Screen name="ThoughtRecords">{() => <Page name="records" />}</Stack.Screen>
          <Stack.Screen name="CbtThoughtRecord" component={ThoughtRecordRoute as never} />
          <Stack.Screen name="Crisis">{() => <Page name="help" />}</Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
    </RepositoryProvider>,
  );
  await waitFor(() => expect(repos.isReady).toBe(true));
  await repos.thoughts.save({
    action: "a", distortions: [], emotion: "e", reframe: "r", situation: "as saved", thought: "t",
  });
  const id = (await repos.thoughts.list())[0]!.id;
  act(() => navigation.navigate("CbtThoughtRecord", { recordId: id }));
  await waitFor(() => expect(view.getByTestId("thought-input").props.value).toBe("as saved"));
  return view;
}

it("keeps what was changed when someone looks at another page and comes back", async () => {
  const view = await openRecord();
  fireEvent.changeText(view.getByTestId("thought-input"), "changed since");
  act(() => navigation.navigate("Crisis"));
  await view.findByText("help");
  await act(async () => navigation.goBack());
  await act(async () => undefined);
  expect(view.getByTestId("thought-input").props.value).toBe("changed since");
});

it("asks before a changed record is lost, whichever way someone leaves", async () => {
  const view = await openRecord();
  fireEvent.changeText(view.getByTestId("thought-input"), "changed since");
  act(() => navigation.goBack());
  fireEvent.press(await view.findByText("Keep writing"));
  expect(view.getByTestId("thought-input").props.value).toBe("changed since");
  act(() => navigation.goBack());
  fireEvent.press(await view.findByText("Don't save"));
  expect(await view.findByText("records")).toBeTruthy();
  expect((await repos.thoughts.list())[0]?.situation).toBe("as saved");
});

it("brings a half-written change back after the app went away", async () => {
  const view = await openRecord();
  const { id } = (await repos.thoughts.list())[0]!;
  fireEvent.changeText(view.getByTestId("thought-input"), "half-written");
  await waitFor(async () => expect(await repos.drafts.read("thought", id)).not.toBeNull(), { timeout: 4000 });
  view.unmount();

  const again = render(
    <RepositoryProvider databaseName="thoughts.db">
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name="CbtThoughtRecord" component={ThoughtRecordRoute as never} initialParams={{ recordId: id }} />
        </Stack.Navigator>
      </NavigationContainer>
    </RepositoryProvider>,
  );
  expect(await again.findByTestId("draft-back-toast")).toBeTruthy();
  expect(again.getByTestId("thought-input").props.value).toBe("half-written");
});
