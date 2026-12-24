/** Both contracts: "today" is backend commit 1a720d35, "planned" is IF-17. */
import { createAccountApi, REQUIRED_CONSENTS } from "./accountApi";
import { createAuthSession } from "./authSession";
import { ApiError } from "./http";
import { createTestServer, type Handler } from "./testServer";

const BASE = "http://users.test";
const LOGIN = "POST /api/v1/auth/login";
const REFRESH = "POST /api/v1/auth/refresh";
const CONSENT = "POST /api/v1/users/me/consent";
const DELETE = "DELETE /api/v1/users/me";
const REAUTH = "POST /api/v1/auth/reauth";
const PASSWORD = "POST /api/v1/users/me/password";
const EMAIL = "synthetic.tester@example.com";

const refusal = (code: string) => ({ error: { code, message: "no", request_id: "r" } });

async function setup(overrides: Record<string, Handler> = {}) {
  let issued = 0;
  const tokens = () => ({
    json: {
      access_token: `access-${(issued += 1)}`,
      expires_in: 900,
      refresh_token: `refresh-${issued}`,
    },
  });
  const server = createTestServer({
    [LOGIN]: tokens,
    [REFRESH]: tokens,
    "POST /api/v1/auth/logout": () => ({ status: 204 }),
    "GET /api/v1/users/me": () => ({
      json: { display_name: "Tester", email: EMAIL, user_id: "user-1" },
    }),
    ...overrides,
  });
  let stored: string | null = null;
  const auth = createAuthSession({
    fetchImpl: server.fetchImpl,
    storage: {
      clear: async () => void (stored = null),
      read: async () => stored,
      write: async (value) => void (stored = value),
    },
    userServiceUrl: BASE,
  });
  const account = createAccountApi({
    auth,
    fetchImpl: server.fetchImpl,
    userServiceUrl: BASE,
  });
  await auth.signIn(EMAIL, "Synthetic1pass");
  server.calls.length = 0;
  const expired = jest.fn();
  auth.onEnded(expired);
  return { account, auth, expired, ...server };
}

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("signing up", () => {
  const REGISTER = "POST /api/v1/auth/register";
  const NEW = { displayName: "Sam", email: EMAIL, password: "Synthetic1pass" };

  it.each([
    ["created, today", 201, { user_id: "user-1" }, true],
    // Signing in now would send a second link and kill the first.
    ["accepted, planned", 202, { status: "accepted" }, false],
    ["address in use, today", 409, { detail: "Email already registered" }, true],
  ])("knows whether signing in can work when %s", async (_name, status, json, canSignIn) => {
    const { account, calls } = await setup({ [REGISTER]: () => ({ json, status }) });
    await expect(account.register(NEW)).resolves.toBe(canSignIn);
    expect(calls[0]?.body).toEqual({
      display_name: "Sam",
      email: EMAIL,
      password: "Synthetic1pass",
    });
  });

  it("does not claim success when the service is down", async () => {
    const { account } = await setup({ [REGISTER]: () => ({ json: {}, status: 503 }) });
    await expect(account.register(NEW)).rejects.toMatchObject({ kind: "server" });
  });

  it("verifies with either kind of link", async () => {
    const { account, calls } = await setup({
      "POST /api/v1/auth/verify-email": () => ({ status: 204 }),
    });
    await account.verifyEmail("t/1", "user-1");
    await account.verifyEmail("t/1");
    expect(calls.map(({ path, body }) => [path, body])).toEqual([
      ["/api/v1/auth/verify-email?user_id=user-1&token=t%2F1", { token: "t/1", user_id: "user-1" }],
      ["/api/v1/auth/verify-email", { token: "t/1" }],
    ]);
  });
});

describe("consent", () => {
  const record = (consent_type: string, over: Record<string, unknown> = {}) => ({
    consent_type,
    granted: true,
    granted_at: "2026-12-24T10:00:00Z",
    version: "1.0",
    ...over,
  });
  const list = (json: unknown[]): Record<string, Handler> => ({
    "GET /api/v1/users/me/consent": () => ({ json }),
  });
  const all = REQUIRED_CONSENTS.map((type) => record(type));

  it("needs every document, at this version, not taken back since", async () => {
    const check = async (records: unknown[]) =>
      (await setup(list(records))).account.hasRequiredConsents();
    expect(await check(all)).toBe(true);
    expect(await check(all.slice(1))).toBe(false);
    expect(await check([...all.slice(1), record("terms_of_service", { version: "0.9" })])).toBe(false);
    expect(
      await check([
        record("privacy_policy", { granted: false, granted_at: "2026-12-24T11:00:00Z" }),
        ...all,
      ]),
    ).toBe(false);
  });

  it("records each choice, a refused contact too, and gets a token that shows it", async () => {
    const { account, calls, count } = await setup({ [CONSENT]: () => ({ json: {}, status: 201 }) });
    await account.recordConsents({ crisisContact: false });
    expect(
      calls.filter(({ body }) => body?.consent_type).map(({ body }) => [body?.consent_type, body?.granted]),
    ).toEqual([...REQUIRED_CONSENTS.map((type) => [type, true]), ["crisis_contact", false]]);
    expect(count(REFRESH)).toBe(1);
  });

  it("accepts that today's service does not know the two new types, and nothing else", async () => {
    const refuse = (...types: string[]): Record<string, Handler> => ({
      [CONSENT]: ({ body }) =>
        types.includes(body?.consent_type as string)
          ? { json: { detail: "Invalid consent type" }, status: 400 }
          : { json: {}, status: 201 },
    });
    const today = await setup(refuse("ai_companion_disclosure", "crisis_contact"));
    await expect(today.account.recordConsents({ crisisContact: true })).resolves.toBeUndefined();
    const broken = await setup(refuse("privacy_policy"));
    await expect(broken.account.recordConsents({ crisisContact: true })).rejects.toBeInstanceOf(ApiError);
  });
});

describe("changing the password", () => {
  it("signs this device in again with the new one", async () => {
    const { account, calls } = await setup({ [PASSWORD]: () => ({ status: 204 }) });
    await expect(account.changePassword("Synthetic1pass", "Another2pass")).resolves.toBe(true);
    expect(calls.find(({ path }) => path.endsWith("/login"))?.body).toEqual({
      email: EMAIL,
      password: "Another2pass",
    });
  });

  it("sends it again when not every device was signed out", async () => {
    let tries = 0;
    const { account, count } = await setup({
      [PASSWORD]: () =>
        (tries += 1) === 1
          ? { json: refusal("IDENTITY_BACKEND_UNAVAILABLE"), status: 503 }
          : { status: 204 },
    });
    await expect(account.changePassword("Synthetic1pass", "Another2pass")).resolves.toBe(true);
    expect(count(PASSWORD)).toBe(2);
  });

  it("planned: knows it changed when the second try no longer knows the old one", async () => {
    let tries = 0;
    const { account, auth } = await setup({
      [PASSWORD]: () =>
        (tries += 1) === 1
          ? { json: refusal("IDENTITY_BACKEND_UNAVAILABLE"), status: 503 }
          : { json: refusal("INVALID_PASSWORD"), status: 400 },
    });
    await expect(account.changePassword("Synthetic1pass", "Another2pass")).resolves.toBe(true);
    expect(auth.currentUser()?.id).toBe("user-1");
  });

  it.each([
    ["it was changed", true],
    ["it was not", false],
  ])("finds out by signing in when the answers do not say: %s", async (_name, isChanged) => {
    const { account } = await setup({
      [LOGIN]: ({ body }) =>
        (body?.password === "Another2pass") === isChanged || body?.password === "Synthetic1pass"
          ? { json: { access_token: "a", expires_in: 900, refresh_token: "r" } }
          : { json: refusal("INVALID_CREDENTIALS"), status: 401 },
      [PASSWORD]: () => ({ json: refusal("IDENTITY_BACKEND_UNAVAILABLE"), status: 503 }),
    });
    const change = account.changePassword("Synthetic1pass", "Another2pass");
    if (isChanged) await expect(change).resolves.toBe(true);
    else await expect(change).rejects.toMatchObject({ status: 503 });
  });

  it("says so when it changed but signing in again did not work", async () => {
    let logins = 0;
    const { account, auth } = await setup({
      [LOGIN]: () =>
        (logins += 1) === 1
          ? { json: { access_token: "a", expires_in: 900, refresh_token: "r" } }
          : { json: {}, status: 503 },
      [PASSWORD]: () => ({ status: 204 }),
    });
    await expect(account.changePassword("Synthetic1pass", "Another2pass")).resolves.toBe(false);
    expect(auth.currentUser()).toBeNull();
  });
});

describe("deleting the account", () => {
  it("planned: proves the password first, and sends the proof along", async () => {
    let proof: string | undefined;
    const { account } = await setup({
      [DELETE]: ({ headers }) => {
        proof = headers["X-Reauth-Token"];
        return { json: { erasure_request_id: "e" }, status: 202 };
      },
      [REAUTH]: () => ({ json: { expires_in: 300, reauth_token: "proof-1" } }),
    });
    await account.deleteAccount("Synthetic1pass");
    expect(proof).toBe("proof-1");
  });

  it("planned: a proof that ran out does not end the session", async () => {
    const { account, auth, expired } = await setup({
      [DELETE]: () => ({ json: refusal("REAUTH_REQUIRED"), status: 401 }),
      [REAUTH]: () => ({ json: { expires_in: 300, reauth_token: "proof-1" } }),
    });
    await expect(account.deleteAccount("Synthetic1pass")).rejects.toMatchObject({
      code: "REAUTH_REQUIRED",
    });
    expect(expired).not.toHaveBeenCalled();
    expect(auth.currentUser()).not.toBeNull();
  });

  it("planned: a wrong password deletes nothing, and does not end the session", async () => {
    const { account, count, expired } = await setup({
      [DELETE]: () => ({ status: 204 }),
      [REAUTH]: () => ({ json: refusal("INVALID_CREDENTIALS"), status: 401 }),
    });
    await expect(account.deleteAccount("wrong")).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect(count(DELETE)).toBe(0);
    // One try, not two: the server counts them and locks after five.
    expect(count(REAUTH)).toBe(1);
    expect(expired).not.toHaveBeenCalled();
  });

  it("today: a wrong password deletes nothing either", async () => {
    let logins = 0;
    const { account, count } = await setup({
      [DELETE]: () => ({ status: 204 }),
      [LOGIN]: () =>
        (logins += 1) === 1
          ? { json: { access_token: "a", expires_in: 900, refresh_token: "r" } }
          : { json: { detail: "Invalid email or password" }, status: 401 },
      [REAUTH]: () => ({ json: { detail: "Not Found" }, status: 404 }),
    });
    await expect(account.deleteAccount("wrong")).rejects.toMatchObject({ kind: "unauthorized" });
    expect(count(DELETE)).toBe(0);
  });
});

it("keeps an error code, but never text that could repeat what was sent", async () => {
  const { account } = await setup({
    "POST /api/v1/auth/password/reset": () => ({
      json: { detail: { code: "Password hunter2 is wrong" } },
      status: 400,
    }),
  });
  await expect(account.resetPassword("t", "Hunter2pass")).rejects.toMatchObject({
    code: undefined,
    status: 400,
  });
});
