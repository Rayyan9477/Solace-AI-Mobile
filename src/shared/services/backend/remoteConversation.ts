/**
 * One open conversation with the orchestrator.
 *
 * @description Adds the two things a chat screen needs on top of the raw API:
 *
 *   - **Order.** Turns are sent one at a time, so a message typed while Solace
 *     is still answering cannot overtake the one before it.
 *   - **Safe retry.** The chat endpoint is not idempotent. After a timeout the
 *     server may well have handled the turn, so a retry first checks the
 *     history and picks up that reply instead of sending the message twice.
 *
 * @module shared/services/backend
 */

import { logSilentFailure } from "../../utils/logSilentFailure";
import {
  HISTORY_LIMIT,
  type ChatApi,
  type ChatReply,
  type RemoteMessage,
} from "./chatApi";
import type {
  ConversationIndex,
  IndexedConversation,
} from "./conversationIndex";

export interface RemoteConversation {
  send(text: string): Promise<ChatReply>;
  retry(text: string): Promise<ChatReply>;
}

export function createRemoteConversation({
  chat,
  index,
  userId,
  conversation,
  history,
  now = Date.now,
}: {
  readonly chat: ChatApi;
  readonly index: ConversationIndex;
  readonly userId: string;
  readonly conversation: IndexedConversation;
  readonly history: readonly RemoteMessage[];
  readonly now?: () => number;
}): RemoteConversation {
  let messageCount = history.length;
  let queue: Promise<unknown> = Promise.resolve();

  const inOrder = (
    turn: () => Promise<ChatReply>,
  ): Promise<ChatReply> => {
    const result = queue.then(turn);
    queue = result.catch(() => undefined);
    return result;
  };

  const recordTurn = async (count: number): Promise<void> => {
    messageCount = count;
    try {
      await index.put(userId, {
        ...conversation,
        messageCount,
        lastActivityAt: now(),
      });
    } catch (error) {
      // Only the list's count and ordering are stale; the ids are saved.
      logSilentFailure("conversationIndex.put", error);
    }
  };

  const sendNow = async (text: string): Promise<ChatReply> => {
    const reply = await chat.sendMessage(conversation, text);
    await recordTurn(messageCount + 2);
    return reply;
  };

  return {
    send: (text) => inOrder(() => sendNow(text)),

    retry: (text) =>
      inOrder(async () => {
        const latest = await chat.loadHistory(conversation);
        const [asked, answered] = latest.slice(-2);
        const alreadyHandled =
          latest.length > messageCount &&
          // At the limit the count stops growing and proves nothing.
          messageCount < HISTORY_LIMIT &&
          asked?.role === "user" &&
          asked.text === text &&
          answered?.role === "assistant";
        if (!alreadyHandled) return sendNow(text);
        await recordTurn(latest.length);
        return { text: answered.text, crisis: answered.crisis };
      }),
  };
}
