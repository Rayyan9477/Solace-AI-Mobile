/**
 * ChatsListScreen Tests — prototype v4.2 #24 (Sprint 8 reskin).
 *
 * Behavior-focused: render, header, filter pills, conversation rows, FAB,
 * search button, accessibility roles, filter switching.
 */

jest.unmock("@/shared/theme/useTheme");
jest.mock("@/shared/theme/useTheme", () =>
  jest.requireActual("@/shared/theme/useTheme"),
);

import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { ThemeProvider } from "@/shared/theme/useTheme";
import {
  ChatsListScreen,
  ConversationsListScreen,
  type ChatsListScreenProps,
  type Conversation,
} from "./ChatsListScreen";

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

const DEFAULT_CONVERSATIONS: Conversation[] = [
  {
    id: "work-stress",
    title: "Work stress & boundaries",
    preview: "Let us reframe that meeting…",
    searchText: "Let us reframe that meeting…",
    msgs: 12,
    time: "3m ago",
    unread: true,
  },
  {
    id: "morning-anxiety",
    title: "Morning anxiety routine",
    preview: "Try starting with 5 breaths before…",
    searchText: "Try starting with 5 breaths before…",
    msgs: 8,
    time: "2h ago",
  },
  {
    id: "processing-breakup",
    title: "Processing the breakup",
    preview: "Grief takes time — that is okay.",
    searchText: "Grief takes time — that is okay.",
    msgs: 34,
    time: "1d ago",
  },
  {
    id: "sleep-routine",
    title: "Sleep routine check-in",
    preview: "Your bedtime has improved by 20 min",
    searchText: "Your bedtime has improved by 20 min",
    msgs: 6,
    time: "3d ago",
  },
  {
    id: "interview-prep",
    title: "Handling the interview",
    preview: "Congratulations on getting to stage 3!",
    searchText: "Congratulations on getting to stage 3!",
    msgs: 22,
    time: "1w ago",
  },
];

const baseProps: ChatsListScreenProps = {
  conversations: DEFAULT_CONVERSATIONS,
  onNewConversation: jest.fn(),
  onConversationPress: jest.fn(),
};

describe("ChatsListScreen (v4.2 #24)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the screen container", () => {
    const { getByTestId } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    expect(getByTestId("chats-list-screen")).toBeTruthy();
  });

  it("says in a word what the page is", () => {
    const { getByRole } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    expect(getByRole("header").props.children).toBe("Chats");
  });

  it("invites with one sentence and the button when there is nothing yet", () => {
    const { getByTestId, getByText } = renderWithTheme(
      <ChatsListScreen {...baseProps} conversations={[]} />,
    );
    expect(getByTestId("empty-state-text").props.children).toBe(
      "Whatever is on your mind, you can say it here.",
    );
    expect(getByText("New chat")).toBeTruthy();
  });

  it("says what thought records are", () => {
    const onThoughtRecords = jest.fn();
    const { getByTestId, getByText } = renderWithTheme(
      <ChatsListScreen {...baseProps} onThoughtRecords={onThoughtRecords} />,
    );
    expect(getByText("Look at one hard thought, step by step")).toBeTruthy();
    fireEvent.press(getByTestId("thought-records-link"));
    expect(onThoughtRecords).toHaveBeenCalled();
  });

  it("renders the search button with proper a11y", () => {
    const { getByTestId } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    const btn = getByTestId("search-button");
    expect(btn.props.accessibilityRole).toBe("button");
    expect(btn.props.accessibilityLabel).toBe("Search conversations");
  });

  it("finds a conversation by what was said in it", () => {
    const { getByTestId, getByText, queryByTestId } = renderWithTheme(
      <ChatsListScreen {...baseProps} />,
    );
    fireEvent.press(getByTestId("search-button"));
    fireEvent.changeText(getByTestId("search-input"), "GRIEF takes");
    expect(getByTestId("conversation-row-processing-breakup")).toBeTruthy();
    expect(queryByTestId("conversation-row-work-stress")).toBeNull();
    fireEvent.changeText(getByTestId("search-input"), "zebra");
    expect(getByText("Nothing matches.")).toBeTruthy();
    fireEvent.press(getByTestId("search-button"));
    expect(getByTestId("conversation-row-work-stress")).toBeTruthy();
  });

  it("renders the FAB with proper a11y", () => {
    const { getByTestId } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    const fab = getByTestId("new-conversation-fab");
    expect(fab.props.accessibilityRole).toBe("button");
    expect(fab.props.accessibilityLabel).toBe("New chat");
  });

  it("invokes onNewConversation when FAB pressed", () => {
    const onNewConversation = jest.fn();
    const { getByTestId } = renderWithTheme(
      <ChatsListScreen {...baseProps} onNewConversation={onNewConversation} />,
    );
    fireEvent.press(getByTestId("new-conversation-fab"));
    expect(onNewConversation).toHaveBeenCalledTimes(1);
  });

  it("renders all 5 default conversations ", () => {
    const { getByTestId } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    DEFAULT_CONVERSATIONS.forEach((c) => {
      expect(getByTestId(`conversation-row-${c.id}`)).toBeTruthy();
    });
  });

  it("invokes onConversationPress with id when a row is pressed", () => {
    const onConversationPress = jest.fn();
    const { getByTestId } = renderWithTheme(
      <ChatsListScreen
        {...baseProps}
        onConversationPress={onConversationPress}
      />,
    );
    fireEvent.press(getByTestId("conversation-row-work-stress"));
    expect(onConversationPress).toHaveBeenCalledWith("work-stress");
  });

  it("renders an unread dot only on unread items", () => {
    const { getByTestId, queryByTestId } = renderWithTheme(
      <ChatsListScreen {...baseProps} />,
    );
    expect(getByTestId("unread-dot-work-stress")).toBeTruthy();
    expect(queryByTestId("unread-dot-morning-anxiety")).toBeNull();
  });

  it("renders the conversation title in the row", () => {
    const { getByText } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    expect(getByText("Work stress & boundaries")).toBeTruthy();
  });

  it("shows message count and time-ago", () => {
    const { getByText } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    expect(getByText("12 messages")).toBeTruthy();
    expect(getByText("3m ago")).toBeTruthy();
  });

  it("conversation row has button role for screen readers", () => {
    const { getByTestId } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    const row = getByTestId("conversation-row-work-stress");
    expect(row.props.accessibilityRole).toBe("button");
  });

  it("does not render legacy chat-item testIDs", () => {
    const { queryByTestId } = renderWithTheme(
      <ChatsListScreen {...baseProps} />,
    );
    expect(queryByTestId("chat-item-1")).toBeNull();
    expect(queryByTestId("segmented-control")).toBeNull();
    expect(queryByTestId("see-all-recent")).toBeNull();
  });

  it("does not render the legacy 'My AI Chats' title", () => {
    const { queryByText } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    expect(queryByText("My AI Chats")).toBeNull();
  });

  it("FAB meets minimum 44pt touch target", () => {
    const { getByTestId } = renderWithTheme(<ChatsListScreen {...baseProps} />);
    const fab = getByTestId("new-conversation-fab");
    const styles = Array.isArray(fab.props.style)
      ? fab.props.style.flat()
      : [fab.props.style];
    const merged = styles.reduce(
      (acc: Record<string, unknown>, s: Record<string, unknown> | undefined) => ({
        ...acc,
        ...(s ?? {}),
      }),
      {},
    );
    expect(merged.height).toBeGreaterThanOrEqual(44);
  });

  it("exports a ConversationsListScreen alias pointing at the same component", () => {
    expect(ConversationsListScreen).toBe(ChatsListScreen);
  });

  it("offers no search where the words are not on the device", () => {
    const conversations = DEFAULT_CONVERSATIONS.map(({ searchText: _, ...rest }) => rest);
    const { queryByTestId } = renderWithTheme(
      <ChatsListScreen {...baseProps} conversations={conversations} />,
    );
    expect(queryByTestId("search-button")).toBeNull();
  });
});
