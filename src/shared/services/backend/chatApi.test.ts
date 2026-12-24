import { createAuthSession } from "./authSession";
import { createChatApi, type ChatApi } from "./chatApi";
import { requestJson } from "./http";
import { createRemoteConversation } from "./remoteConversation";
import { createTestServer, type Handler } from "./testServer";

const CHAT = "POST /api/v1/orchestrator/chat";
const SESSIONS = "POST /api/v1/orchestrator/sessions";
const HISTORY = "GET /api/v1/orchestrator/sessions/session-1/history";
const REF = { sessionId: "session-1", threadId: "thread-1" };

const SAFE_FLAGS = {
  risk_level: "NONE",
  crisis_detected: false,
  crisis_type: null,
  requires_escalation: false,
  triggered_keywords: [],
};

const reply = (overrides: Record<string, unknown> = {}) => ({
  response: "Hello! Good to hear from you.",
  thread_id: "thread-1",
  session_id: "session-1",
  intent: "general_chat",
  intent_confidence: 0.5,
  safety_flags: SAFE_FLAGS,
  processing_time_ms: 7557.02,
  agents_used: ["safety", "chat"],
  metadata: { request_id: "r", phase: "completed" },
  ...overrides,
});

const entry = (
  id: string,
  role: string,
  content: string,
  metadata: Record<string, unknown> = {},
) => ({
  message_id: id,
  role,
  content,
  timestamp: "2026-12-23T21:50:35.887163+00:00",
  metadata,
});

const history = (...messages: unknown[]) => ({
  thread_id: "thread-1",
  messages,
  message_count: messages.length,
  last_activity: null,
});

function setup(routes: Record<string, Handler>) {
  const server = createTestServer(routes);
  const chat: ChatApi = createChatApi("http://orch.test", {
    currentUser: () => ({ id: "user-1", email: "e", displayName: "d" }),
    request: (url, init) =>
      requestJson(server.fetchImpl, url, { ...init, accessToken: "access-1" }),
  });
  return { chat, ...server };
}

describe("chat API", () => {
  it("creates a conversation for the signed-in user", async () => {
    const { chat, calls } = setup({
      [SESSIONS]: () => ({
        json: {
          session_id: "session-1",
          thread_id: "thread-1",
          created_at: "2026-12-23T21:50:35.861015+00:00",
          metadata: {},
        },
      }),
    });
    await expect(chat.createConversation()).resolves.toMatchObject(REF);
    expect(calls[0]!.body).toEqual({ user_id: "user-1" });
  });

  it("sends the server's own ids back with the message", async () => {
    const { chat, calls } = setup({ [CHAT]: () => ({ json: reply() }) });
    await expect(chat.sendMessage(REF, "Hello")).resolves.toEqual({
      text: "Hello! Good to hear from you.",
      crisis: false,
    });
    expect(calls[0]!.body).toEqual({
      message: "Hello",
      user_id: "user-1",
      session_id: "session-1",
      thread_id: "thread-1",
    });
  });

  it.each([
    ["crisis_detected", { crisis_detected: true }],
    ["requires_escalation", { requires_escalation: true }],
    ["a HIGH risk level", { risk_level: "HIGH" }],
    ["a critical risk level", { risk_level: "critical" }],
  ])("reports a crisis on %s alone", async (_name, flags) => {
    const { chat } = setup({
      [CHAT]: () => ({
        json: reply({ safety_flags: { ...SAFE_FLAGS, ...flags } }),
      }),
    });
    await expect(chat.sendMessage(REF, "x")).resolves.toMatchObject({
      crisis: true,
    });
  });

  // The backend's next contract (its IF-12) drops `safety_flags` and sends
  // `crisis` instead, from ELEVATED upwards. Both must work: the app and the
  // backend are not released together.
  const NEXT_REPLY = {
    response: "I'm here with you.",
    thread_id: "thread-1",
    session_id: "session-1",
    turn_id: "turn-1",
    degraded: [],
    agents: ["chat"],
    request_id: "r",
  };
  const CRISIS = {
    level: "ELEVATED",
    categories: ["hopelessness"],
    resources: [{ name: "988 Lifeline", contact: "988", kind: "phone" }],
    resources_version: "1",
  };

  it.each([
    ["a crisis object", CRISIS, true],
    ["no crisis", null, false],
  ])("understands the next contract with %s", async (_name, crisis, expected) => {
    const { chat } = setup({
      [CHAT]: () => ({ json: { ...NEXT_REPLY, crisis } }),
    });
    await expect(chat.sendMessage(REF, "x")).resolves.toEqual({
      text: "I'm here with you.",
      crisis: expected,
    });
  });

  it.each([
    ["consent is missing", 403, CRISIS, true],
    ["it is rate limited", 429, CRISIS, true],
    ["there is no crisis", 429, null, false],
  ])("keeps the crisis signal on a message refused because %s", async (
    _name,
    status,
    crisis,
    expected,
  ) => {
    const { chat } = setup({
      [CHAT]: () => ({
        status,
        json: { error: { code: "X", message: "m", request_id: "r" }, crisis },
      }),
    });
    await expect(chat.sendMessage(REF, "x")).rejects.toMatchObject({
      crisis: expected,
    });
  });

  it("copes with a failure whose body is not JSON", async () => {
    const { chat } = setup({
      [CHAT]: () => ({ status: 502, text: "<html>Bad gateway</html>" }),
    });
    await expect(chat.sendMessage(REF, "x")).rejects.toMatchObject({
      kind: "server",
      crisis: false,
    });
  });

  it("shows crisis numbers without Markdown markers", async () => {
    const { chat } = setup({
      [CHAT]: () => ({
        json: reply({
          response:
            "Please reach out:\n- **988 Suicide & Crisis Lifeline**: Call or text 988 (24/7)",
        }),
      }),
    });
    const { text } = await chat.sendMessage(REF, "x");
    expect(text).toBe(
      "Please reach out:\n• 988 Suicide & Crisis Lifeline: Call or text 988 (24/7)",
    );
  });

  it.each([
    ["for another thread", { thread_id: "thread-2" }],
    ["that is blank", { response: "" }],
  ])("refuses a reply %s", async (_name, overrides) => {
    const { chat } = setup({ [CHAT]: () => ({ json: reply(overrides) }) });
    await expect(chat.sendMessage(REF, "x")).rejects.toMatchObject({
      kind: "invalid_response",
    });
  });

  it("loads history in order, leaving out system entries", async () => {
    const { chat, calls } = setup({
      [HISTORY]: () => ({
        json: history(
          entry("1", "user", "Hello"),
          entry("2", "system", "internal"),
          entry("3", "assistant", "**Hi**", { is_crisis_response: true }),
        ),
      }),
    });
    const messages = await chat.loadHistory(REF);
    expect(messages.map((m) => [m.role, m.text, m.crisis])).toEqual([
      ["user", "Hello", false],
      ["assistant", "Hi", true],
    ]);
    expect(calls[0]!.path).toContain("thread_id=thread-1&limit=200");
  });

  it.each([
    [403, "forbidden"],
    [422, "rejected"],
    [429, "rate_limited"],
    [500, "server"],
  ])("maps HTTP %d to %s", async (status, kind) => {
    const { chat } = setup({ [CHAT]: () => ({ status, json: {} }) });
    await expect(chat.sendMessage(REF, "x")).rejects.toMatchObject({ kind });
  });

  it("gives up on a server that never answers, without leaking the message", async () => {
    const never = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal!.addEventListener("abort", () => reject(new Error("abort")));
      })) as unknown as typeof fetch;
    const error = await requestJson(never, "http://orch.test", {
      method: "POST",
      body: { message: "private words" },
      timeoutMs: 5,
    }).catch((e: unknown) => e);
    expect(error).toMatchObject({ kind: "timeout" });
    expect(String(error)).not.toContain("private words");
  });
});

describe("an open conversation", () => {
  const open = (chat: ChatApi, put = jest.fn().mockResolvedValue(undefined)) => ({
    put,
    conversation: createRemoteConversation({
      chat,
      index: { remove: jest.fn(), clear: jest.fn(), put, get: jest.fn(), list: jest.fn() },
      userId: "user-1",
      conversation: { ...REF, createdAt: 1, lastActivityAt: 1, messageCount: 0 },
      history: [],
      now: () => 99,
    }),
  });

  it("does not let a second message overtake the first", async () => {
    const order: string[] = [];
    const { chat } = setup({
      [CHAT]: async ({ body }) => {
        order.push(`start ${String(body!.message)}`);
        await new Promise((r) => setTimeout(r, 5));
        order.push(`end ${String(body!.message)}`);
        return { json: reply() };
      },
    });
    const { conversation, put } = open(chat);
    await Promise.all([conversation.send("a"), conversation.send("b")]);
    expect(order).toEqual(["start a", "end a", "start b", "end b"]);
    expect(put).toHaveBeenLastCalledWith(
      "user-1",
      expect.objectContaining({ messageCount: 4, lastActivityAt: 99 }),
    );
  });

  it("picks up the reply instead of resending a turn the server handled", async () => {
    const { chat, count } = setup({
      [CHAT]: () => ({ status: 504, json: {} }),
      [HISTORY]: () => ({
        json: history(
          entry("1", "user", "Hello"),
          entry("2", "assistant", "Hi there", { is_crisis_response: true }),
        ),
      }),
    });
    const { conversation } = open(chat);
    await expect(conversation.send("Hello")).rejects.toBeTruthy();
    await expect(conversation.retry("Hello")).resolves.toEqual({
      text: "Hi there",
      crisis: true,
    });
    expect(count(CHAT)).toBe(1);
  });

  it("finds the reply also when another message was sent in between", async () => {
    let attempts = 0;
    const { chat, count } = setup({
      [CHAT]: () => ((attempts += 1) === 1 ? { status: 504, json: {} } : { json: reply() }),
      [HISTORY]: () => ({
        json: history(
          entry("1", "user", "First"),
          entry("2", "assistant", "Answer to the first"),
          entry("3", "user", "Second"),
          entry("4", "assistant", "Answer to the second"),
        ),
      }),
    });
    const { conversation } = open(chat);
    await expect(conversation.send("First")).rejects.toBeTruthy();
    await conversation.send("Second");
    await expect(conversation.retry("First")).resolves.toMatchObject({
      text: "Answer to the first",
    });
    expect(count(CHAT)).toBe(2);
  });

  it("waits once for an answer that is on its way, then sends again", async () => {
    let attempts = 0;
    const { chat, count } = setup({
      [CHAT]: () => ((attempts += 1) === 1 ? { json: {}, status: 504 } : { json: reply() }),
      [HISTORY]: () => ({ json: history(entry("1", "user", "Hello")) }),
    });
    const { conversation } = open(chat);
    await expect(conversation.send("Hello")).rejects.toBeTruthy();
    await expect(conversation.retry("Hello")).rejects.toMatchObject({ kind: "timeout" });
    expect(count(CHAT)).toBe(1);
    await expect(conversation.retry("Hello")).resolves.toBeTruthy();
    expect(count(CHAT)).toBe(2);
  });

  it("opens an empty conversation the server does not know yet", async () => {
    const { chat } = setup({ [HISTORY]: () => ({ json: {}, status: 404 }) });
    await expect(chat.loadHistory(REF)).resolves.toEqual([]);
  });

  it("opens crisis support for a reply found in the history without a mark", async () => {
    const { chat } = setup({
      [CHAT]: () => ({ json: {}, status: 504 }),
      [HISTORY]: () => ({
        json: history(
          { ...entry("1", "user", "Hello"), metadata: undefined },
          { ...entry("2", "assistant", "Please call or text 988 now."), metadata: undefined },
        ),
      }),
    });
    const { conversation } = open(chat);
    await expect(conversation.send("Hello")).rejects.toBeTruthy();
    await expect(conversation.retry("Hello")).resolves.toMatchObject({ crisis: true });
  });

  it("resends when the server never got the message", async () => {
    let attempts = 0;
    const { chat, count } = setup({
      [CHAT]: () => {
        attempts += 1;
        return attempts === 2
          ? { status: 500, json: {} }
          : { json: reply({ response: `reply ${attempts}` }) };
      },
      // An identical earlier turn must not be mistaken for this one.
      [HISTORY]: () => ({
        json: history(
          entry("1", "user", "Hello"),
          entry("2", "assistant", "reply 1"),
        ),
      }),
    });
    const { conversation } = open(chat);
    await conversation.send("Hello");
    await expect(conversation.send("Hello")).rejects.toBeTruthy();
    await expect(conversation.retry("Hello")).resolves.toMatchObject({
      text: "reply 3",
    });
    expect(count(CHAT)).toBe(3);
  });
});

it("never retries a chat turn that failed for a reason other than 401", async () => {
  const { fetchImpl, count } = createTestServer({
    "POST /api/v1/auth/login": () => ({
      json: { access_token: "a", refresh_token: "r", expires_in: 900 },
    }),
    "GET /api/v1/users/me": () => ({
      json: { user_id: "user-1", email: "e@x.test", display_name: "D" },
    }),
    [CHAT]: () => ({ status: 500, json: {} }),
  });
  const auth = createAuthSession({
    userServiceUrl: "http://users.test",
    fetchImpl,
    storage: {
      read: async () => null,
      write: async () => undefined,
      clear: async () => undefined,
    },
  });
  await auth.signIn("e@x.test", "p");
  await expect(
    createChatApi("http://orch.test", auth).sendMessage(REF, "x"),
  ).rejects.toMatchObject({ kind: "server" });
  expect(count(CHAT)).toBe(1);
});
