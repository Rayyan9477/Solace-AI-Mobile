/**
 * Solace backend entry point.
 *
 * @module shared/services/backend
 */

import { createAccountApi, type AccountApi } from "./accountApi";
import { createAuthSession, type AuthSession } from "./authSession";
import { createChatApi, type ChatApi } from "./chatApi";
import { resolveBackendConfig } from "./config";
import {
  createConversationIndex,
  type ConversationIndex,
} from "./conversationIndex";
import { createTokenStorage } from "./tokenStorage";

import type { FetchLike } from "./http";

export { ApiError, describeWait, type ApiErrorKind } from "./http";
export { CONSENT_VERSION, type AccountApi, type NewAccount } from "./accountApi";
export type { AuthSession, BackendUser } from "./authSession";
export { MAX_MESSAGE_LENGTH } from "./chatApi";
export type { ChatApi, ChatReply, RemoteMessage } from "./chatApi";
export type {
  ConversationIndex,
  IndexedConversation,
} from "./conversationIndex";
export {
  createRemoteConversation,
  type RemoteConversation,
} from "./remoteConversation";

export interface RemoteBackend {
  readonly mode: "remote";
  readonly auth: AuthSession;
  readonly account: AccountApi;
  readonly chat: ChatApi;
  readonly conversations: ConversationIndex;
}

export type Backend =
  | { readonly mode: "demo" }
  | { readonly mode: "misconfigured"; readonly reason: string }
  | RemoteBackend;

let instance: Backend | null = null;

/** The app's one backend. Shared so there is a single owner of the tokens. */
export function getBackend(): Backend {
  instance ??= build();
  return instance;
}

function build(): Backend {
  const config = resolveBackendConfig();
  if (config.mode !== "remote") {
    if (config.mode === "misconfigured") {
      console.error(`Solace backend is misconfigured: ${config.reason}.`);
    }
    return config;
  }
  const { userServiceUrl } = config;
  // Wrapped: browsers reject `fetch` when it is called detached from window.
  const fetchImpl: FetchLike = (input, init) => fetch(input, init);
  const auth = createAuthSession({
    userServiceUrl,
    storage: createTokenStorage(),
    fetchImpl,
  });
  return {
    mode: "remote",
    auth,
    account: createAccountApi({ auth, fetchImpl, userServiceUrl }),
    chat: createChatApi(config.orchestratorUrl, auth),
    conversations: createConversationIndex(),
  };
}
