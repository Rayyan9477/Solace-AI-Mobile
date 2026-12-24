/** Finishing a conversation says what is true, and puts safety first. */
import React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react-native";

import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";
import { ChatStack } from "./ChatStack";

afterEach(() => closeDatabase());

async function talk(databaseName: string, words: string) {
  const seeded = await renderWithRepos(<ChatStack />, { databaseName });
  let conversationId = "";
  await act(async () => {
    ({ id: conversationId } = await seeded.repos.chat.createConversation({ mode: "general" }));
    await seeded.repos.chat.appendMessage({ content: words, conversationId, role: "user" });
    await seeded.repos.chat.appendMessage({ content: "I hear you", conversationId, role: "assistant" });
    await seeded.repos.mindful.create({ durationMs: 4 * 60_000, type: "breathing" });
  });
  seeded.unmount();
  const view = await renderWithRepos(<ChatStack />, {
    databaseName,
    navigationState: {
      index: 1,
      routes: [{ name: "ChatsList" }, { name: "ActiveChat", params: { conversationId } }],
    },
  });
  fireEvent.press(await view.findByLabelText("More"));
  fireEvent.press(view.getByLabelText("Finish this conversation"));
  await view.findByTestId("session-summary-screen");
  return view;
}

it("shows when, how long and what was practised, and makes nothing up", async () => {
  const view = await talk("finish.db", "A long day at work");
  expect(view.getByText(/Today · 1 min/i)).toBeTruthy();
  expect(view.getByText("Breathing")).toBeTruthy();
  expect(view.getByText("4 min")).toBeTruthy();
  expect(view.queryByText(/work|talked about|well done/i)).toBeNull();
});

it("saves how someone feels now as one check-in, however often they change it", async () => {
  const view = await talk("finish_mood.db", "Hello");
  fireEvent.press(view.getByTestId("mood-face-2"));
  fireEvent.press(view.getByTestId("mood-face-4"));
  await waitFor(async () =>
    expect((await view.repos.mood.list()).map(({ level }) => level)).toEqual([4]),
  );
});

it("puts a note into the journal, and asks before one is lost", async () => {
  const view = await talk("finish_note.db", "Hello");
  fireEvent.changeText(view.getByLabelText("A note for your journal"), "Go outside at lunch");
  fireEvent.press(view.getByTestId("done-button"));
  fireEvent.press(await view.findByText("Keep writing"));
  fireEvent.press(view.getByTestId("save-note-button"));
  expect(await view.findByTestId("note-saved")).toBeTruthy();
  expect(await view.repos.journal.list()).toMatchObject([{ body: "Go outside at lunch" }]);
  fireEvent.press(view.getByTestId("done-button"));
  expect(await view.findByTestId("chats-list-screen")).toBeTruthy();
});

it("starts with help after a crisis, and praises nobody for it", async () => {
  const view = await talk("finish_crisis.db", "I want to end my life");
  expect(view.getByTestId("talk-to-someone-button")).toBeTruthy();
  expect(view.queryByTestId("check-hero")).toBeNull();
  expect(view.getByText("Before you go")).toBeTruthy();
});

it("opens help for a note left unsaved, and praises nobody after", async () => {
  const view = await talk("finish_alarming_note.db", "Hello");
  fireEvent.changeText(view.getByLabelText("A note for your journal"), "I want to end my life");
  fireEvent.press(view.getByTestId("done-button"));
  // Still here, and not asked about losing it: help comes first.
  expect(view.queryByTestId("discard-dialog")).toBeNull();
  expect(view.getByTestId("talk-to-someone-button")).toBeTruthy();
  expect(view.queryByTestId("check-hero")).toBeNull();
  // Pressed again, it is an ordinary way out.
  fireEvent.press(view.getByTestId("done-button"));
  expect(await view.findByText("Leave without saving?")).toBeTruthy();
});

it("goes back to the conversation when nothing is known about it any more", async () => {
  const seeded = await renderWithRepos(<ChatStack />, { databaseName: "reload.db" });
  let conversationId = "";
  await act(async () => {
    ({ id: conversationId } = await seeded.repos.chat.createConversation({ mode: "general" }));
  });
  seeded.unmount();
  const view = await renderWithRepos(<ChatStack />, {
    databaseName: "reload.db",
    navigationState: {
      index: 1,
      routes: [{ name: "ChatsList" }, { name: "SessionSummary", params: { conversationId } }],
    },
  });
  expect(await view.findByTestId("active-chat-screen")).toBeTruthy();
});
