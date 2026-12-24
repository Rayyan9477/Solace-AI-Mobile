/**
 * Which server conversations this device knows about.
 *
 * @description The backend has no "list my conversations" endpoint, and history
 *   can only be read with both server ids, so losing them loses the
 *   conversation. This keeps the ids and counts per user, never any message
 *   text. Conversations started on another device do not appear.
 *
 * @module shared/services/backend
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

import type { ConversationRef } from "./chatApi";

export interface IndexedConversation extends ConversationRef {
  readonly createdAt: number;
  readonly lastActivityAt: number;
  readonly messageCount: number;
}

export interface ConversationIndex {
  /** Most recently active first. */
  list(userId: string): Promise<IndexedConversation[]>;
  get(userId: string, sessionId: string): Promise<IndexedConversation | null>;
  put(userId: string, conversation: IndexedConversation): Promise<void>;
  /** Forgets one on this device. The server has no way to delete it. */
  remove(userId: string, sessionId: string): Promise<void>;
  /** Forgets every conversation of this user on this device. */
  clear(userId: string): Promise<void>;
}

const keyFor = (userId: string): string =>
  `@solace/remote_conversations/${userId}`;

export function createConversationIndex(): ConversationIndex {
  // Writes are read-modify-write, so they run one at a time.
  let queue: Promise<unknown> = Promise.resolve();

  const list: ConversationIndex["list"] = async (userId) => {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter(isIndexed)
          .sort((a, b) => b.lastActivityAt - a.lastActivityAt)
      : [];
  };

  return {
    list,

    async get(userId, sessionId) {
      const all = await list(userId);
      return all.find((c) => c.sessionId === sessionId) ?? null;
    },

    put(userId, conversation) {
      const write = queue.then(async () => {
        const others = (await list(userId)).filter(
          (c) => c.sessionId !== conversation.sessionId,
        );
        await AsyncStorage.setItem(
          keyFor(userId),
          JSON.stringify([conversation, ...others]),
        );
      });
      queue = write.catch(() => undefined);
      return write;
    },

    remove(userId, sessionId) {
      const removing = queue.then(async () => {
        const others = (await list(userId)).filter((c) => c.sessionId !== sessionId);
        await AsyncStorage.setItem(keyFor(userId), JSON.stringify(others));
      });
      queue = removing.catch(() => undefined);
      return removing;
    },

    clear(userId) {
      const clearing = queue.then(() => AsyncStorage.removeItem(keyFor(userId)));
      queue = clearing.catch(() => undefined);
      return clearing;
    },
  };
}

function isIndexed(value: unknown): value is IndexedConversation {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.sessionId === "string" &&
    typeof v.threadId === "string" &&
    typeof v.createdAt === "number" &&
    typeof v.lastActivityAt === "number" &&
    typeof v.messageCount === "number"
  );
}
