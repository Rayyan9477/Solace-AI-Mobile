/** A page whose data cannot be read says so. It never just keeps loading. */
import React from "react";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";

import { closeDatabase } from "@/shared/data/db";
import * as db from "@/shared/data/db";
import { RepositoryProvider } from "../providers/RepositoryProvider";
import { JournalStack } from "./stacks/JournalStack";

const open = () =>
  render(
    <RepositoryProvider databaseName="trouble.db">
      <NavigationContainer>
        <JournalStack />
      </NavigationContainer>
    </RepositoryProvider>,
  );

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDatabase();
});

it("offers another try and a person when the storage does not open", async () => {
  const opening = jest.spyOn(db, "openDatabase").mockRejectedValueOnce(new Error("no room"));
  const view = open();
  expect(await view.findByTestId("load-trouble")).toBeTruthy();
  expect(view.getByTestId("crash-help-call")).toBeTruthy();
  opening.mockRestore();
  fireEvent.press(view.getByTestId("crash-retry"));
  expect(await view.findByTestId("journal-empty")).toBeTruthy();
});

it("does so when only the reading fails", async () => {
  const real = await db.openDatabase("trouble.db");
  const reading = jest.spyOn(real, "getAllAsync").mockRejectedValue(new Error("disk I/O error"));
  const view = open();
  expect(await view.findByTestId("load-trouble")).toBeTruthy();
  reading.mockRestore();
  await act(async () => fireEvent.press(view.getByTestId("crash-retry")));
  await waitFor(() => expect(view.getByTestId("journal-empty")).toBeTruthy());
});
