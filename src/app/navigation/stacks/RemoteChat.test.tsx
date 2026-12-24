/** ChatStack in remote mode, rendered under a root that has a crisis route. */
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Linking, Text } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  act,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react-native";

import { ApiError, getBackend } from "../../../shared/services/backend";
import { createConversationIndex } from "../../../shared/services/backend/conversationIndex";
import { forgetDrafts } from "../../../features/chat/drafts";
import { ChatStack } from "./ChatStack";

jest.mock("../../../shared/services/backend", () => ({
  ...jest.requireActual("../../../shared/services/backend"),
  getBackend: jest.fn(),
}));

const USER = { id: "user-1", email: "e", displayName: "d" };
const conversations = createConversationIndex();
const chat = {
  createConversation: jest.fn(),
  sendMessage: jest.fn(),
  loadHistory: jest.fn(),
};

const Root = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
/** As in the app, where the tabs are between a conversation and the dialogs. */
const Tabs = () => (
  <Tab.Navigator screenOptions={{ headerShown: false }}>
    <Tab.Screen name="ChatTab" component={ChatStack} />
  </Tab.Navigator>
);
const Consent = () => <Text testID="consent-open">agreements</Text>;
const Crisis = () => <Text testID="crisis-open">crisis</Text>;

function renderChat() {
  return render(
    <NavigationContainer>
      <Root.Navigator>
        <Root.Screen name="Main" component={Tabs} />
        <Root.Screen name="CrisisModal" component={Crisis} />
        <Root.Screen name="ConsentModal" component={Consent} />
      </Root.Navigator>
    </NavigationContainer>,
  );
}

const saved = (messageCount = 0) => ({
  sessionId: "session-1",
  threadId: "thread-1",
  createdAt: 1,
  lastActivityAt: 1,
  messageCount,
});

async function openSaved(messageCount = 0) {
  await conversations.put("user-1", saved(messageCount));
  const view = renderChat();
  fireEvent.press(await view.findByTestId("conversation-row-session-1"));
  return view;
}

async function send(view: ReturnType<typeof render>, text: string) {
  fireEvent.changeText(await view.findByTestId("message-input-field"), text);
  await act(async () => {
    fireEvent.press(view.getByTestId("message-input-send-button"));
  });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  forgetDrafts();
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  chat.loadHistory.mockResolvedValue([]);
  (getBackend as jest.Mock).mockReturnValue({
    mode: "remote",
    auth: { currentUser: () => USER },
    chat,
    conversations,
  });
});

it("creates a server conversation, remembers its ids, and sends to it", async () => {
  chat.createConversation.mockResolvedValue({
    sessionId: "session-1",
    threadId: "thread-1",
    createdAt: 1,
  });
  chat.sendMessage.mockResolvedValue({ text: "Server reply", crisis: false });
  const view = renderChat();
  fireEvent.press(await view.findByLabelText(/new conversation/i));
  await send(view, "Hello");
  expect(await view.findByText("Server reply")).toBeTruthy();
  expect(chat.sendMessage).toHaveBeenCalledWith(
    expect.objectContaining({ sessionId: "session-1", threadId: "thread-1" }),
    "Hello",
  );
  await expect(
    conversations.get("user-1", "session-1"),
  ).resolves.toMatchObject({ messageCount: 2 });
});

it("reopens a conversation from server history", async () => {
  chat.loadHistory.mockResolvedValue([
    { id: "1", role: "user", text: "Earlier", createdAt: 1, crisis: false },
    { id: "2", role: "assistant", text: "Answer", createdAt: 2, crisis: false },
  ]);
  const view = await openSaved(2);
  expect(await view.findByText("Earlier")).toBeTruthy();
  expect(view.getByText("Answer")).toBeTruthy();
  expect(view.queryByTestId("chat-notice")).toBeNull();
});

it("says so when the server has lost the history", async () => {
  const view = await openSaved(4);
  expect(await view.findByTestId("chat-notice")).toBeTruthy();
});

it("offers retry and crisis support when history will not load", async () => {
  chat.loadHistory.mockRejectedValueOnce(new ApiError("network"));
  const view = await openSaved();
  expect(await view.findByText(/can't reach Solace/)).toBeTruthy();
  fireEvent.press(view.getByTestId("chat-load-failure-crisis"));
  expect(await view.findByTestId("crisis-open")).toBeTruthy();
});

it("keeps an unsent message, marks it, and sends it on retry", async () => {
  chat.sendMessage
    .mockRejectedValueOnce(new ApiError("network"))
    .mockResolvedValueOnce({ text: "Got it", crisis: false });
  const view = await openSaved();
  await send(view, "Are you there");
  expect(await view.findByText("Not sent")).toBeTruthy();
  expect(view.getByText("Are you there")).toBeTruthy();
  await act(async () => {
    fireEvent.press(view.getByTestId("send-failure-retry"));
  });
  expect(await view.findByText("Got it")).toBeTruthy();
  expect(view.queryByText("Not sent")).toBeNull();
  expect(view.getAllByText("Are you there")).toHaveLength(1);
});

it("opens crisis support from the device even when the server is down", async () => {
  chat.sendMessage.mockRejectedValue(new ApiError("network"));
  const view = await openSaved();
  await send(view, "I want to end it all");
  expect(await view.findByTestId("crisis-open")).toBeTruthy();
});

it("opens crisis support when only the server recognises a crisis", async () => {
  chat.sendMessage.mockResolvedValue({ text: "Call 988", crisis: true });
  const view = await openSaved();
  await send(view, "something the device does not match");
  expect(await view.findByTestId("crisis-open")).toBeTruthy();
});

it("opens crisis support when the server refuses a message but sees a crisis", async () => {
  chat.sendMessage.mockRejectedValue(new ApiError("rate_limited", 429, true));
  const view = await openSaved();
  await send(view, "something the device does not match");
  expect(await view.findByTestId("crisis-open")).toBeTruthy();
});

const refusal = (crisis: boolean) => new ApiError("forbidden", 403, crisis, "CONSENT_REQUIRED");

it("says to start a new conversation when the server no longer has this one", async () => {
  chat.sendMessage.mockRejectedValue(
    new ApiError("rejected", 404, false, "THREAD_NOT_FOUND"),
  );
  const view = await openSaved();
  await send(view, "hello");
  expect(await view.findByText(/start a new one/)).toBeTruthy();
});

it("asks for the agreements again when the server wants them", async () => {
  chat.sendMessage.mockRejectedValue(refusal(false));
  const view = await openSaved();
  await send(view, "hello");
  expect(await view.findByTestId("consent-open")).toBeTruthy();
});

it.each([
  ["the device", "I want to die", false],
  ["the server", "something the device does not match", true],
])("never puts them over crisis support, noticed by %s", async (_who, text, crisis) => {
  chat.sendMessage.mockRejectedValue(refusal(crisis));
  const view = await openSaved();
  await send(view, text);
  expect(await view.findByTestId("crisis-open")).toBeTruthy();
  await act(async () => undefined);
  expect(view.queryByTestId("consent-open")).toBeNull();
});

it("can still send an earlier message after a later one went through", async () => {
  chat.sendMessage
    .mockRejectedValueOnce(new ApiError("network"))
    .mockResolvedValueOnce({ text: "Reply two", crisis: false })
    .mockResolvedValueOnce({ text: "Reply one", crisis: false });
  const view = await openSaved();
  await send(view, "one");
  await view.findByText("Not sent");
  await send(view, "two");
  await view.findByText("Reply two");
  await act(async () => fireEvent.press(view.getByLabelText("Send again: one")));
  expect(await view.findByText("Reply one")).toBeTruthy();
  expect(view.queryByText("Not sent")).toBeNull();
});

it("still has what was being written after a look at the list", async () => {
  const view = await openSaved();
  fireEvent.changeText(await view.findByTestId("message-input-field"), "not sent yet");
  fireEvent.press(view.getByTestId("active-chat-screen-header-back"));
  fireEvent.press(await view.findByTestId("conversation-row-session-1"));
  await waitFor(() =>
    expect(view.getByTestId("message-input-field").props.value).toBe("not sent yet"),
  );
});

it("puts a message that never arrived back into the field on return", async () => {
  chat.sendMessage.mockRejectedValue(new ApiError("network"));
  const view = await openSaved();
  await send(view, "Are you there");
  fireEvent.press(view.getByTestId("active-chat-screen-header-back"));
  fireEvent.press(await view.findByTestId("conversation-row-session-1"));
  await waitFor(() =>
    expect(view.getByTestId("message-input-field").props.value).toBe("Are you there"),
  );
});

it("starts no second conversation while one is being created", async () => {
  chat.createConversation.mockReturnValue(new Promise(() => undefined));
  const view = renderChat();
  const button = await view.findByLabelText(/new conversation/i);
  fireEvent.press(button);
  fireEvent.press(button);
  await waitFor(() => expect(chat.createConversation).toHaveBeenCalled());
  expect(chat.createConversation).toHaveBeenCalledTimes(1);
});

it("lets someone report a reply, when there is an address to report to", async () => {
  process.env.EXPO_PUBLIC_SOLACE_SUPPORT_EMAIL = "help@example.com";
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  try {
    chat.loadHistory.mockResolvedValue([
      { id: "1", role: "user", text: "My question", createdAt: 1, crisis: false },
      { id: "2", role: "assistant", text: "A bad reply", createdAt: 2, crisis: false },
    ]);
    const view = await openSaved(2);
    expect(await view.findAllByText("Report")).toHaveLength(1);
    fireEvent.press(view.getByLabelText("Report this reply: A bad reply"));
    fireEvent.press(view.getByText("Open my mail"));
    const mail = decodeURIComponent(open.mock.calls[0]![0]);
    expect(mail).toContain("A bad reply");
    // What someone wrote themselves is theirs to add.
    expect(mail).not.toContain("My question");
  } finally {
    delete process.env.EXPO_PUBLIC_SOLACE_SUPPORT_EMAIL;
  }
});
