/**
 * Chat routes backed by the Solace orchestrator.
 *
 * @description Used by `ChatStack` when the build is configured with a backend.
 *   The server owns the transcript, so nothing is copied into SQLite and this
 *   works on web, where the local repositories are no-ops.
 *
 *   The route's `conversationId` is the server's `session_id`. The matching
 *   `thread_id` is looked up on the device and never put in the route, because
 *   on web the route is the URL.
 */

import React from "react";
import type { NavigationProp } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import {
  ActiveChatScreen,
  SendMessageError,
  type ChatMessage,
  type SendMessage,
} from "../../../features/chat/screens/ActiveChatScreen";
import {
  ChatsListScreen,
  type Conversation,
} from "../../../features/chat/screens/ChatsListScreen";
import { ServiceNotice } from "../../../shared/components/molecules/feedback/ServiceNotice";
import { ScreenContainer } from "../../../shared/components/atoms/layout";
import { ScreenSkeleton } from "../ScreenSkeleton";
import {
  ApiError,
  createRemoteConversation,
  describeWait,
  getBackend,
  type BackendUser,
  type IndexedConversation,
  type RemoteBackend,
  type RemoteConversation,
  type RemoteMessage,
} from "../../../shared/services/backend";
import type {
  ChatStackParamList,
  RootStackParamList,
} from "../../../shared/types/navigation";
import { finishSession } from "./SessionSummary";
import { useWriteToUs } from "../WriteToUs";
import { useVoice } from "../useVoice";
import { ConversationMenu, conversationTitle } from "./ConversationMenu";
import { formatTimeAgo } from "../../../shared/utils/formatTimeAgo";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import type { ActiveChatProps, ChatsListProps } from "./ChatSplit";

const noop = (): void => undefined;

function useRemote(): { backend: RemoteBackend; user: BackendUser | null } {
  const backend = getBackend();
  if (backend.mode !== "remote") {
    throw new Error("RemoteChat rendered without a backend");
  }
  return { backend, user: backend.auth.currentUser() };
}

function openCrisisSupport(
  navigation: Pick<NavigationProp<ChatStackParamList>, "getParent">,
): void {
  navigation
    .getParent<NavigationProp<RootStackParamList>>()
    ?.navigate("CrisisModal", { screen: "CrisisSupport" });
}

const needsConsent = (error: unknown): boolean =>
  error instanceof ApiError && error.code === "CONSENT_REQUIRED";

/**
 * Asks over the conversation, so that what was typed is still there after.
 * Never over crisis support, and not first thing when someone is in crisis:
 * then the notice below the message stays, and trying again asks.
 */
function askAgainIfNeeded(
  error: unknown,
  navigation: Pick<NavigationProp<ChatStackParamList>, "getParent">,
  isFirstTry = false,
): void {
  if (!needsConsent(error)) return;
  if (isFirstTry && error instanceof ApiError && error.crisis) return;
  let root = navigation.getParent<NavigationProp<RootStackParamList>>();
  // The tabs are in between, and know nothing of what is open above them.
  for (let above = root?.getParent(); above; above = above.getParent()) root = above as typeof root;
  const { routes = [] } = root?.getState() ?? {};
  if (routes.some(({ name }) => name === "CrisisModal")) return;
  root?.navigate("ConsentModal");
}

function describeFailure(error: unknown, action: string): string {
  if (needsConsent(error)) {
    return `The agreements have changed, so ${action}. Please read them and try again.`;
  }
  // Trying again cannot help here.
  if (error instanceof ApiError && error.code === "THREAD_NOT_FOUND") {
    return `Solace no longer has this conversation, so ${action}. Please start a new one from your chats.`;
  }
  switch (error instanceof ApiError ? error.kind : undefined) {
    case "network":
      return `We can't reach Solace right now, so ${action}. Check your connection and try again.`;
    case "timeout":
      return `Solace is taking too long to answer, so ${action}. Please try again.`;
    case "rate_limited":
      return `That's a lot of messages at once, so ${action}. Please wait ${describeWait(error as ApiError, "a minute")} and try again.`;
    default:
      return `Something went wrong on our side, so ${action}. Please try again.`;
  }
}

// ---------------------------------------------------------------------------
// Conversation list
// ---------------------------------------------------------------------------

export function RemoteChatsList({
  navigation,
  openConversationId,
  revision,
}: ChatsListProps): React.ReactElement {
  const { backend, user } = useRemote();
  const userId = user?.id;
  const [conversations, setConversations] = React.useState<
    readonly IndexedConversation[] | null
  >(null);
  const [failure, setFailure] = React.useState<string | null>(null);
  const creatingRef = React.useRef(false);

  React.useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const load = async (): Promise<void> => {
      try {
        const list = await backend.conversations.list(userId);
        if (!cancelled) setConversations(list);
      } catch (error) {
        logSilentFailure("conversationIndex.list", error);
        if (cancelled) return;
        setConversations([]);
        setFailure("We couldn't load your conversations on this device.");
      }
    };
    void load();
    // Coming back from a conversation changes its count and position.
    const unsubscribe = navigation.addListener("focus", () => void load());
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [backend, navigation, openConversationId, revision, userId]);

  const startConversation = async (): Promise<void> => {
    if (!userId || creatingRef.current) return;
    creatingRef.current = true;
    setFailure(null);
    try {
      const created = await backend.chat.createConversation();
      // Saved before opening: without its ids the conversation is unreachable.
      await backend.conversations.put(userId, {
        ...created,
        lastActivityAt: created.createdAt,
        messageCount: 0,
      });
      navigation.navigate("ActiveChat", { conversationId: created.sessionId }, { pop: true });
    } catch (error) {
      logSilentFailure("chat.createConversation", error);
      setFailure(describeFailure(error, "a new conversation didn't start"));
      askAgainIfNeeded(error, navigation);
    } finally {
      creatingRef.current = false;
    }
  };

  if (!conversations) return <ScreenSkeleton testID="chats-list-skeleton" />;

  return (
    <>
      <ChatsListScreen
        conversations={conversations.map(toListItem)}
        selectedId={openConversationId}
        onNewConversation={() => void startConversation()}
        onConversationPress={(id) =>
          navigation.navigate("ActiveChat", { conversationId: id }, { pop: true })
        }
        onThoughtRecords={() => navigation.navigate("ThoughtRecords")}
      />
      {failure ? (
        <ServiceNotice
          testID="chats-failure"
          message={failure}
          onRetry={() => void startConversation()}
          onCrisisSupport={() => openCrisisSupport(navigation)}
        />
      ) : null}
    </>
  );
}

function toListItem(conversation: IndexedConversation): Conversation {
  return {
    id: conversation.sessionId,
    title: conversationTitle(conversation.createdAt),
    // No message text is kept on the device, so there is nothing to preview.
    preview:
      conversation.messageCount > 0
        ? "Open to read this conversation"
        : "No messages yet",
    hue: "sage",
    tag: "Support",
    msgs: conversation.messageCount,
    time: formatTimeAgo(conversation.lastActivityAt),
  };
}

// ---------------------------------------------------------------------------
// Conversation
// ---------------------------------------------------------------------------

type ChatState =
  | { readonly status: "loading" }
  | {
      readonly status: "failed";
      readonly message: string;
      readonly canRetry: boolean;
    }
  | {
      readonly status: "ready";
      readonly remote: RemoteConversation;
      readonly messages: ChatMessage[];
      readonly historyMissing: boolean;
    };

export function RemoteActiveChat({
  navigation,
  route,
  besideList,
  onActivity,
}: ActiveChatProps): React.ReactElement {
  const { backend, user } = useRemote();
  const userId = user?.id;
  const conversationId = route.params?.conversationId;
  const [attempt, setAttempt] = React.useState(0);
  const [state, setState] = React.useState<ChatState>({ status: "loading" });
  const [isRemoving, setIsRemoving] = React.useState(false);
  const voice = useVoice();
  const writeToUs = useWriteToUs();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();

  React.useEffect(() => {
    let cancelled = false;
    const finish = (next: ChatState): void => {
      if (!cancelled) setState(next);
    };
    setState({ status: "loading" });
    void (async () => {
      try {
        const conversation =
          userId && conversationId
            ? await backend.conversations.get(userId, conversationId)
            : null;
        if (!userId || !conversation) {
          finish({
            status: "failed",
            canRetry: false,
            message:
              "This conversation isn't on this device. You can start a new one from your chats.",
          });
          return;
        }
        const history = await backend.chat.loadHistory(conversation);
        finish({
          status: "ready",
          messages: history.map(toScreenMessage),
          // The server answers "no such thread" with an empty list, so the
          // only sign that it lost a conversation is that we remember one.
          historyMissing: history.length === 0 && conversation.messageCount > 0,
          remote: createRemoteConversation({
            chat: backend.chat,
            index: backend.conversations,
            userId,
            conversation,
            history,
          }),
        });
      } catch (error) {
        logSilentFailure("chat.loadHistory", error);
        finish({
          status: "failed",
          canRetry: true,
          message: describeFailure(error, "this conversation didn't open"),
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt, backend, conversationId, userId]);

  if (state.status === "loading") {
    return <ScreenSkeleton testID="active-chat-skeleton" />;
  }

  const showCrisisSupport = (): void => openCrisisSupport(navigation);

  if (state.status === "failed") {
    return (
      <ScreenContainer testID="active-chat-failed">
        <ServiceNotice
          testID="chat-load-failure"
          message={state.message}
          onRetry={
            state.canRetry
              ? () => setAttempt((n) => n + 1)
              : undefined
          }
          onCrisisSupport={showCrisisSupport}
        />
      </ScreenContainer>
    );
  }

  const { remote } = state;
  const remove = async (): Promise<void> => {
    setIsRemoving(false);
    if (!userId || !conversationId) return;
    try {
      await backend.conversations.remove(userId, conversationId);
      onActivity?.();
      navigation.navigate("ChatsList", undefined, { pop: true });
    } catch (error) {
      reportWriteFailure({
        operation: "conversationIndex.remove",
        error,
        message: "That didn't work. Please try again.",
      });
    }
  };
  return (
    <>
    <ActiveChatScreen
      key={conversationId}
      conversationId={conversationId}
      account={userId}
      initialMessages={state.messages}
      statusLabel="AI companion"
      notice={
        state.historyMissing
          ? "Earlier messages in this conversation are no longer available."
          : undefined
      }
      onClose={besideList ? undefined : () => navigation.navigate("ChatsList", undefined, { pop: true })}
      onCrisisSupport={showCrisisSupport}
      voice={voice}
      onReportReply={writeToUs.report ?? undefined}
      onMorePress={() => setIsRemoving(true)}
      moreLabel="Take this conversation off your list"
      onFinish={(facts) => conversationId && finishSession(navigation, conversationId, facts)}
      onCrisisDetected={showCrisisSupport}
      onSendMessage={toScreenSend((text) => remote.send(text).finally(onActivity), navigation)}
      onRetryMessage={toScreenSend(
        (text) => remote.retry(text).finally(onActivity),
        navigation,
        false,
      )}
    />
    <ConversationMenu
      isOnServer
      visible={isRemoving}
      onClose={() => setIsRemoving(false)}
      onDelete={() => void remove()}
    />
    {failureToast}
    {writeToUs.dialog}
    </>
  );
}

function toScreenSend(
  send: RemoteConversation["send"],
  navigation: ActiveChatProps["navigation"],
  isFirstTry = true,
): SendMessage {
  return async (text) => {
    try {
      const { text: reply, crisis } = await send(text);
      return { reply, crisis };
    } catch (error) {
      // `ApiError` carries a kind and a status, never the message text.
      logSilentFailure("chat.sendMessage", error);
      askAgainIfNeeded(error, navigation, isFirstTry);
      throw new SendMessageError(
        describeFailure(error, "your message didn't send"),
        error instanceof ApiError && error.crisis,
      );
    }
  };
}

function toScreenMessage(message: RemoteMessage): ChatMessage {
  return {
    id: message.id,
    role: message.role === "user" ? "user" : "ai",
    text: message.text,
    timestamp: message.createdAt,
  };
}
