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
import { ApiError } from "./http";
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

  /** How long the conversation was when a message failed. */
  const failedAt = new Map<string, number>();
  /** Messages the server has, whose answer was given time to come. */
  const waitedFor = new Set<string>();

  const sendNow = async (text: string): Promise<ChatReply> => {
    if (!failedAt.has(text)) failedAt.set(text, messageCount);
    const reply = await chat.sendMessage(conversation, text);
    failedAt.delete(text);
    await recordTurn(messageCount + 2);
    return reply;
  };

  return {
    send: (text) => inOrder(() => sendNow(text)),

    retry: (text) =>
      inOrder(async () => {
        const latest = await chat.loadHistory(conversation);
        // Others may have been sent since, so not only the last one counts.
        const from = failedAt.get(text) ?? messageCount;
        const asked = latest.findIndex(
          (message, at) =>
            at >= from &&
            message.role === "user" &&
            message.text === text &&
            latest[at + 1]?.role === "assistant",
        );
        const answered = latest[asked + 1];
        const last = latest[latest.length - 1];
        const hasArrived = latest.length > from && last?.role === "user" && last.text === text;
        if (hasArrived && !waitedFor.has(text)) {
          // Once: an answer that failed for good will not come by waiting.
          waitedFor.add(text);
          // It arrived, and is being answered. Sent again it would be there twice.
          throw new ApiError("timeout");
        }
        // At the limit the count stops growing and proves nothing.
        if (from >= HISTORY_LIMIT || asked < 0 || !answered) return sendNow(text);
        failedAt.delete(text);
        await recordTurn(latest.length);
        // The next version's history does not say which replies were for a crisis.
        const crisis = answered.crisis || /\b988\b/.test(answered.text);
        return { text: answered.text, crisis };
      }),
  };
}
