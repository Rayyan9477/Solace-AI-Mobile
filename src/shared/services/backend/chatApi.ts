/**
 * Orchestrator chat client (REST).
 *
 * @description Request and response shapes follow
 *   `services/orchestrator_service/src/api.py`. The server requires `user_id`
 *   in the body and rejects any value but the token's own, so it is always
 *   taken from the session.
 *
 * @module shared/services/backend
 */

import type { AuthSession } from "./authSession";
import { ApiError, asRecord, hasCrisisObject, stringField } from "./http";

/** The two ids the server issues for a conversation. Both are needed. */
export interface ConversationRef {
  readonly sessionId: string;
  /**
   * Treat as sensitive: keep it out of logs, URLs and route params. The server
   * looks conversations up by this id alone.
   */
  readonly threadId: string;
}

export interface RemoteMessage {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly text: string;
  readonly createdAt: number;
  /** The server answered with its crisis script. */
  readonly crisis: boolean;
}

export interface ChatReply {
  readonly text: string;
  /**
   * The server wants crisis support shown. Today's backend keeps this set for
   * the rest of the thread; its next contract reports it per message.
   */
  readonly crisis: boolean;
}

export interface ChatApi {
  createConversation(): Promise<ConversationRef & { createdAt: number }>;
  sendMessage(ref: ConversationRef, text: string): Promise<ChatReply>;
  loadHistory(ref: ConversationRef): Promise<RemoteMessage[]>;
}

/**
 * Above the slowest turn, so the client does not abandon one the server is
 * about to finish: today it can wait a minute for its model. The next version
 * stops at 20 seconds.
 */
export const CHAT_TIMEOUT_MS = 70_000;

/** The longest message the next version takes. Today it is 10,000. */
export const MAX_MESSAGE_LENGTH = 4_000;

/** The most history the server returns in one call. */
export const HISTORY_LIMIT = 200;

export function createChatApi(
  orchestratorUrl: string,
  auth: Pick<AuthSession, "request" | "currentUser">,
): ChatApi {
  const api = `${orchestratorUrl}/api/v1/orchestrator`;

  const userId = (): string => {
    const user = auth.currentUser();
    if (!user) throw new ApiError("unauthorized", 401);
    return user.id;
  };

  return {
    async createConversation() {
      const body = asRecord(
        await auth.request(`${api}/sessions`, {
          method: "POST",
          body: { user_id: userId() },
        }),
      );
      return {
        sessionId: stringField(body, "session_id"),
        threadId: stringField(body, "thread_id"),
        createdAt: parseTimestamp(body.created_at),
      };
    },

    async sendMessage(ref, text) {
      const body = asRecord(
        await auth.request(`${api}/chat`, {
          method: "POST",
          timeoutMs: CHAT_TIMEOUT_MS,
          body: {
            message: text,
            user_id: userId(),
            session_id: ref.sessionId,
            thread_id: ref.threadId,
          },
        }),
      );
      if (
        body.session_id !== ref.sessionId ||
        body.thread_id !== ref.threadId
      ) {
        // The reply belongs to some other conversation. Never show it.
        throw new ApiError("invalid_response");
      }
      return {
        text: toPlainText(stringField(body, "response")),
        crisis: hasCrisisObject(body) || flagsCrisis(body.safety_flags),
      };
    },

    async loadHistory(ref) {
      const query = `thread_id=${encodeURIComponent(ref.threadId)}&limit=${HISTORY_LIMIT}`;
      const answer = await auth
        .request(`${api}/sessions/${encodeURIComponent(ref.sessionId)}/history?${query}`)
        .catch((error: unknown) => {
          // Before the first message there may be nothing on the server yet.
          if (error instanceof ApiError && error.status === 404) return { messages: [] };
          throw error;
        });
      const body = asRecord(answer);
      if (!Array.isArray(body.messages)) throw new ApiError("invalid_response");
      return body.messages.flatMap((entry: unknown): RemoteMessage[] => {
        const message = asRecord(entry);
        const { role } = message;
        // `system` entries are the server's own bookkeeping.
        if (role !== "user" && role !== "assistant") return [];
        const { content, metadata } = message;
        if (typeof content !== "string" || !content.trim()) return [];
        return [
          {
            id: stringField(message, "message_id"),
            role,
            text: role === "assistant" ? toPlainText(content) : content,
            createdAt: parseTimestamp(message.timestamp),
            crisis:
              typeof metadata === "object" &&
              metadata !== null &&
              (metadata as Record<string, unknown>).is_crisis_response === true,
          },
        ];
      });
    },
  };
}

/**
 * Today's contract; the next one replaces `safety_flags` with `crisis`. Any one
 * signal is enough: a missed crisis costs more than a false one.
 */
function flagsCrisis(flags: unknown): boolean {
  if (typeof flags !== "object" || flags === null) return false;
  const { crisis_detected, requires_escalation, risk_level } =
    flags as Record<string, unknown>;
  const level = typeof risk_level === "string" ? risk_level.toUpperCase() : "";
  return (
    crisis_detected === true ||
    requires_escalation === true ||
    level === "HIGH" ||
    level === "CRITICAL"
  );
}

/**
 * Replies use light Markdown (bold, dashes), which chat bubbles do not render.
 * It matters most in crisis replies, where `**988 …**` would otherwise put
 * asterisks around the phone number.
 */
function toPlainText(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^- /gm, "• ");
}

function parseTimestamp(value: unknown): number {
  const parsed = typeof value === "string" ? Date.parse(value) : NaN;
  if (Number.isNaN(parsed)) throw new ApiError("invalid_response");
  return parsed;
}
