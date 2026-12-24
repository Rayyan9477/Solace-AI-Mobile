/**
 * Chat Stack Navigator
 * @description Navigation stack for AI therapy chatbot feature screens.
 *
 * Sprint 4 (prototype v4.2): slimmed to ChatsList + ActiveChat.
 * Sprint 8 additions: VoiceSession (#25), SessionSummary (#26), CbtThoughtRecord
 * (#27). New routes are wrapped in lightweight containers so feature screens can
 * keep their explicit prop interfaces (no implicit `route` coupling).
 *
 * Sprint 11: ChatsList wired to `chat.listConversations()`. ActiveChat
 * persists each user/assistant turn via `chat.appendMessage()` (write path).
 *
 * Phase 1.6: the three swallowed writes here now report. A failed
 * `createConversation` used to leave the "+" button looking inert (roadmap
 * B5); a failed `appendMessage` left the turn on screen while the transcript
 * was never written, so reopening the conversation lost it without warning.
 */

import React, { useCallback, useState } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { NavigationProp } from "@react-navigation/native";
import type {
  ChatStackParamList,
  RootStackParamList,
} from "../../../shared/types/navigation";

import { ChatsListScreen } from "../../../features/chat/screens/ChatsListScreen";
import {
  ActiveChatScreen,
  type ChatMessage as ScreenChatMessage,
} from "../../../features/chat/screens/ActiveChatScreen";
import type { Conversation as ScreenConversation } from "../../../features/chat/screens/ChatsListScreen";
import { VoiceSessionScreen } from "../../../features/chat/screens/VoiceSessionScreen";
import { SessionSummaryScreen } from "../../../features/chat/screens/SessionSummaryScreen";
import {
  CbtThoughtRecordScreen,
  type CbtField,
  type CbtStepIndex,
} from "../../../features/chat/screens/CbtThoughtRecordScreen";
import { ScreenSkeleton } from "../ScreenSkeleton";
import { formatTimeAgo } from "../../../shared/utils/formatTimeAgo";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { getBackend } from "../../../shared/services/backend";
import { useReadTrouble, useRepositories } from "../../providers/RepositoryProvider";
import { MissingPage } from "../MissingPage";
import { useStoredData } from "../useStoredData";
import { ThoughtRecordRoute, ThoughtRecordsRoute } from "./ThoughtRecords";
import {
  createChatRoutes,
  type ActiveChatProps,
  type ChatsListProps,
} from "./ChatSplit";
import { ConversationMenu, conversationTitle } from "./ConversationMenu";
import { RemoteActiveChat, RemoteChatsList } from "./RemoteChat";
import { sendMessage as mockSendMessage } from "../../../features/chat/services/mockChatService";
import type {
  ChatConversation,
  ChatMessage,
} from "../../../shared/data/types";

const Stack = createNativeStackNavigator<ChatStackParamList>();

const noop = (): void => {
  /* placeholder — wired to real handlers in a future sprint */
};

// ---------------------------------------------------------------------------
// Containers (provide concrete props for feature screens)
// ---------------------------------------------------------------------------

function ChatsListScreenContainer({
  navigation,
  openConversationId,
  revision,
}: ChatsListProps): React.ReactElement {
  const { chat } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const enriched = useStoredData<readonly EnrichedConversation[]>(
    async ({ chat: chats }) => {
      const list = await chats.listConversations();
      // One query per conversation, for its count and latest text. Fine for
      // the few dozen conversations a person has on one device.
      return Promise.all(
        list.map(async (conv) => {
          const messages = await chats.listMessages(conv.id);
          return {
            conv,
            msgCount: messages.length,
            preview: messages[messages.length - 1]?.content ?? "",
            startedAt: messages[0]?.createdAt ?? conv.updatedAt ?? Date.now(),
            searchText: messages.map(({ content }) => content).join(" "),
          };
        }),
      );
    },
    `${openConversationId ?? ""}:${revision ?? 0}`,
  );

  const handleNewConversation = useCallback(async () => {
    try {
      const created = await chat.createConversation({ mode: "general" });
      navigation.navigate("ActiveChat", { conversationId: created.id });
    } catch (error) {
      // Roadmap B5: this is the "+" that did nothing. Not navigating is
      // correct — there is no conversation to navigate to — but the user has
      // to be told that, or the button reads as broken.
      reportWriteFailure({
        operation: "chat.createConversation",
        error,
        message: "We couldn't start a new conversation. Please try again.",
      });
    }
  }, [chat, navigation, reportWriteFailure]);

  if (!enriched) {
    return (
      <ScreenSkeleton testID="chats-list-skeleton" />
    );
  }

  const screenConversations = enriched.map(toScreenConversation);

  return (
    <>
      <ChatsListScreen
        conversations={screenConversations}
        selectedId={openConversationId}
        onNewConversation={handleNewConversation}
        onConversationPress={(id) =>
          navigation.navigate("ActiveChat", { conversationId: id })
        }
        onThoughtRecords={() => navigation.navigate("ThoughtRecords")}
      />
      {failureToast}
    </>
  );
}

function ActiveChatScreenContainer({
  navigation,
  route,
  besideList,
  onActivity,
}: ActiveChatProps): React.ReactElement {
  const { chat, isReady } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const conversationId = route.params?.conversationId;
  const [messages, setMessages] = React.useState<
    readonly ChatMessage[] | null
  >(null);

  const [isMissing, setIsMissing] = useState(false);
  const { report } = useReadTrouble();

  React.useEffect(() => {
    if (!isReady || !conversationId) return;
    let cancelled = false;
    void (async () => {
      try {
        const [all, list] = await Promise.all([
          chat.listConversations(),
          chat.listMessages(conversationId),
        ]);
        if (cancelled) return;
        setIsMissing(!all.some(({ id }) => id === conversationId));
        setMessages(list);
      } catch (error) {
        logSilentFailure("chat.listMessages", error);
        if (!cancelled) report(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chat, conversationId, isReady, report]);

  // Write path: persist every user message + every AI reply.
  const handleSendMessage = useCallback(
    async (
      text: string,
    ): Promise<{ reply: string; action?: ScreenChatMessage["action"] }> => {
      if (!isReady || !conversationId) {
        return { reply: "I'm here. Tell me more." };
      }
      // The turn is already on screen by the time we get here, so a failed
      // write cannot be rolled back — the honest move is to say the
      // transcript is not being kept, before the user types anything they
      // would mind losing.
      const reportTranscriptLoss = (error: unknown, role: string): void => {
        reportWriteFailure({
          operation: "chat.appendMessage",
          error,
          message:
            "This conversation isn't being saved right now. You can keep talking, but it won't be here later.",
          // Never log `content`: chat bodies are the most sensitive text in
          // the app after journal entries.
          context: { conversationId, role },
        });
      };

      try {
        await chat.appendMessage({
          conversationId,
          role: "user",
          content: text,
        });
      } catch (error) {
        reportTranscriptLoss(error, "user");
      }
      // Generate the assistant reply via the real mock service so the user
      // sees varied responses, then persist the SAME reply so reloading the
      // conversation shows the history they actually experienced.
      let reply: string;
      try {
        const response = await mockSendMessage({ input: text, mode: "cbt" });
        reply = response.text;
      } catch (error) {
        // Service-level failure — fall back to a brief acknowledgement so the
        // conversation never strands the user without a response. No toast:
        // this one HAS a visible fallback, so the user is not misled.
        logSilentFailure("mockChatService.sendMessage", error, {
          conversationId,
        });
        reply = "I'm here. Tell me more.";
      }
      try {
        await chat.appendMessage({
          conversationId,
          role: "assistant",
          content: reply,
        });
      } catch (error) {
        reportTranscriptLoss(error, "assistant");
      }
      onActivity?.();
      return { reply };
    },
    [chat, conversationId, isReady, onActivity, reportWriteFailure],
  );

  const [isDeleting, setIsDeleting] = useState(false);
  const remove = async (): Promise<void> => {
    setIsDeleting(false);
    try {
      await chat.deleteConversation(conversationId);
      onActivity?.();
      navigation.navigate("ChatsList");
    } catch (error) {
      reportWriteFailure({
        operation: "chat.deleteConversation",
        error,
        message: "We couldn't delete this conversation. Please try again.",
      });
    }
  };

  const openCrisisSupport = (): void => {
    navigation
      .getParent<NavigationProp<RootStackParamList>>()
      ?.navigate("CrisisModal", { screen: "CrisisSupport" });
  };

  if (!isReady || !messages) {
    return (
      <ScreenSkeleton testID="active-chat-skeleton" />
    );
  }

  if (isMissing) {
    return (
      <MissingPage
        what="This conversation"
        back="All conversations"
        onBack={() => navigation.navigate("ChatsList")}
        testID="conversation-missing"
      />
    );
  }

  return (
    <>
      <ActiveChatScreen
        conversationId={conversationId}
        initialMessages={messages.map(toScreenMessage)}
        onSendMessage={handleSendMessage}
        statusLabel="Demo · scripted replies"
        onClose={besideList ? undefined : () => navigation.navigate("ChatsList")}
        onCrisisSupport={openCrisisSupport}
        onMorePress={() => setIsDeleting(true)}
        moreLabel="Delete this conversation"
        // Classifier tripwire — open the root-mounted crisis modal.
        // Send is not blocked; modal is additive overlay.
        onCrisisDetected={openCrisisSupport}
      />
      <ConversationMenu
        visible={isDeleting}
        onClose={() => setIsDeleting(false)}
        onDelete={() => void remove()}
      />
      {failureToast}
    </>
  );
}

function VoiceSessionScreenContainer(): React.ReactElement {
  const [paused, setPaused] = useState<boolean>(false);
  const handleToggle = useCallback(() => {
    setPaused((p) => !p);
  }, []);
  return (
    <VoiceSessionScreen
      isPaused={paused}
      onClose={noop}
      onTogglePause={handleToggle}
      onSwitchToKeyboard={noop}
      onEnd={noop}
    />
  );
}

function SessionSummaryScreenContainer(): React.ReactElement {
  return (
    <SessionSummaryScreen
      onShare={noop}
      onScheduleReminder={noop}
      onBackToHome={noop}
    />
  );
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

const HUE_BY_INDEX: ScreenConversation["hue"][] = [
  "sage",
  "lavender",
  "peach",
  "aurora",
];

interface EnrichedConversation {
  conv: ChatConversation;
  msgCount: number;
  preview: string;
  searchText: string;
  startedAt: number;
}

function toScreenConversation(
  enriched: EnrichedConversation,
  index: number,
): ScreenConversation {
  const { conv, msgCount, preview, searchText, startedAt } = enriched;
  return {
    id: conv.id,
    title: conv.title ?? conversationTitle(startedAt),
    preview: preview || "No messages yet",
    searchText,
    hue: HUE_BY_INDEX[index % HUE_BY_INDEX.length] ?? "sage",
    tag: conv.mode === "cbt"
      ? "CBT"
      : conv.mode === "mindfulness"
        ? "Mindfulness"
        : conv.mode === "sleep"
          ? "Sleep"
          : "Support",
    msgs: msgCount,
    time: formatTimeAgo(conv.lastMessageAt ?? conv.updatedAt),
  };
}

function toScreenMessage(msg: ChatMessage): ScreenChatMessage {
  return {
    id: msg.id,
    role: msg.role === "user" ? "user" : "ai",
    text: msg.content,
    timestamp: msg.createdAt,
  };
}

// ---------------------------------------------------------------------------
// Stack
// ---------------------------------------------------------------------------

const demoRoutes = createChatRoutes(ChatsListScreenContainer, ActiveChatScreenContainer);
const remoteRoutes = createChatRoutes(RemoteChatsList, RemoteActiveChat);

export function ChatStack(): React.ReactElement {
  // Fixed for the life of the app, so the routes never swap underneath a user.
  const isRemote = getBackend().mode === "remote";
  return (
    <Stack.Navigator
      initialRouteName="ChatsList"
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen
        name="ChatsList"
        component={isRemote ? remoteRoutes.ChatsListRoute : demoRoutes.ChatsListRoute}
      />
      <Stack.Screen
        name="ActiveChat"
        component={isRemote ? remoteRoutes.ActiveChatRoute : demoRoutes.ActiveChatRoute}
      />
      <Stack.Screen
        name="VoiceSession"
        component={VoiceSessionScreenContainer}
      />
      <Stack.Screen
        name="SessionSummary"
        component={SessionSummaryScreenContainer}
      />
      <Stack.Screen name="ThoughtRecords" component={ThoughtRecordsRoute} />
      <Stack.Screen
        name="CbtThoughtRecord"
        component={ThoughtRecordRoute}
      />
    </Stack.Navigator>
  );
}
