import { createAuthSession, type AuthSession } from "./authSession";
import { createTestServer, type Handler } from "./testServer";
import type { TokenStorage } from "./tokenStorage";

const BASE = "http://users.test";
const LOGIN = "POST /api/v1/auth/login";
const REFRESH = "POST /api/v1/auth/refresh";
const LOGOUT = "POST /api/v1/auth/logout";
const ME = "GET /api/v1/users/me";

const PROFILE = {
  user_id: "user-1",
  email: "synthetic.tester@example.com",
  display_name: "Synthetic Tester",
  role: "user",
  status: "pending_verification",
  timezone: "UTC",
  locale: "en-US",
  avatar_url: null,
  bio: null,
  email_verified: false,
  created_at: "2026-12-23T21:50:35.376888Z",
  last_login: null,
};

const USER = {
  id: "user-1",
  email: "synthetic.tester@example.com",
  displayName: "Synthetic Tester",
};

const tokens = (n: number, expiresIn = 900) => ({
  access_token: `access-${n}`,
  refresh_token: `refresh-${n}`,
  token_type: "Bearer",
  expires_in: expiresIn,
});

function memoryStorage(): TokenStorage & { value: string | null } {
  return {
    value: null,
    async read() {
      return this.value;
    },
    async write(next) {
      this.value = next;
    },
    async clear() {
      this.value = null;
    },
  };
}

function setup(overrides: Record<string, Handler> = {}) {
  const clock = { now: 1_000_000 };
  const storage = memoryStorage();
  const server = createTestServer({
    [LOGIN]: () => ({ json: tokens(1) }),
    [REFRESH]: () => ({ json: tokens(2) }),
    [LOGOUT]: () => ({ status: 204 }),
    [ME]: () => ({ json: PROFILE }),
    ...overrides,
  });
  const build = (): AuthSession =>
    createAuthSession({
      userServiceUrl: BASE,
      storage,
      fetchImpl: server.fetchImpl,
      now: () => clock.now,
    });
  return { auth: build(), build, clock, storage, ...server };
}

const signIn = (auth: AuthSession) =>
  auth.signIn("synthetic.tester@example.com", "Synthetic1pass");

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("signing in", () => {
  it("logs in, identifies the user, and survives a relaunch", async () => {
    const { auth, build, calls } = setup();
    await expect(signIn(auth)).resolves.toEqual(USER);
    expect(calls[0]!.body).toEqual({
      email: "synthetic.tester@example.com",
      password: "Synthetic1pass",
    });
    expect(calls[1]!.token).toBe("access-1");
    await expect(build().restore()).resolves.toEqual(USER);
  });

  it("stores nothing when the credentials are wrong", async () => {
    const { auth, storage } = setup({
      [LOGIN]: () => ({
        status: 401,
        json: { detail: "Invalid email or password" },
      }),
    });
    await expect(signIn(auth)).rejects.toMatchObject({ kind: "unauthorized" });
    expect(storage.value).toBeNull();
  });

  it("stores nothing when the profile cannot be read", async () => {
    const { auth, storage } = setup({ [ME]: () => ({ status: 503, json: {} }) });
    await expect(signIn(auth)).rejects.toMatchObject({ kind: "server" });
    expect(storage.value).toBeNull();
    expect(auth.currentUser()).toBeNull();
  });

  it.each([
    ["not JSON", { text: "<html>" }],
    ["missing a token", { json: { access_token: "a", expires_in: 900 } }],
  ])("rejects a login response that is %s", async (_name, response) => {
    const { auth } = setup({ [LOGIN]: () => response });
    await expect(signIn(auth)).rejects.toMatchObject({
      kind: "invalid_response",
    });
  });

  it("treats a corrupt saved session as signed out", async () => {
    const { auth, storage } = setup();
    storage.value = "{not json";
    await expect(auth.restore()).resolves.toBeNull();
  });
});

describe("refreshing", () => {
  it("shares one refresh between concurrent requests", async () => {
    // The backend revokes every session if a refresh token is used twice.
    const { auth, clock, count } = setup();
    await signIn(auth);
    clock.now += 900_000;
    await Promise.all([
      auth.request(`${BASE}/api/v1/users/me`),
      auth.request(`${BASE}/api/v1/users/me`),
      auth.request(`${BASE}/api/v1/users/me`),
    ]);
    expect(count(REFRESH)).toBe(1);
  });

  it("shares one refresh when several requests get a 401 together", async () => {
    const { auth, count } = setup({
      [ME]: ({ token }) =>
        token === "access-2" || count(ME) === 1
          ? { json: PROFILE }
          : { status: 401, json: { detail: "Token has been revoked" } },
    });
    await signIn(auth);
    await Promise.all([auth.refreshProfile(), auth.refreshProfile()]);
    expect(count(REFRESH)).toBe(1);
  });

  it("saves the rotated refresh token", async () => {
    const { auth, clock, storage } = setup();
    await signIn(auth);
    clock.now += 900_000;
    await auth.refreshProfile();
    expect(JSON.parse(storage.value!).refreshToken).toBe("refresh-2");
  });

  it("ends the session when the server rejects the refresh", async () => {
    const { auth, clock, storage } = setup({
      [REFRESH]: () => ({
        status: 401,
        json: { detail: "No active session found. Please log in again." },
      }),
    });
    const expired = jest.fn();
    auth.onEnded(expired);
    await signIn(auth);
    clock.now += 900_000;
    await expect(auth.refreshProfile()).rejects.toMatchObject({
      kind: "unauthorized",
    });
    expect(expired).toHaveBeenCalledTimes(1);
    expect(storage.value).toBeNull();
  });

  it("keeps the session when the refresh fails for lack of a network", async () => {
    const { auth, clock, storage } = setup({
      [REFRESH]: () => {
        throw new TypeError("Failed to fetch");
      },
    });
    const expired = jest.fn();
    auth.onEnded(expired);
    await signIn(auth);
    clock.now += 900_000;
    await expect(auth.refreshProfile()).rejects.toMatchObject({
      kind: "network",
    });
    expect(expired).not.toHaveBeenCalled();
    expect(storage.value).not.toBeNull();
    expect(auth.currentUser()).toEqual(USER);
  });

  it("does not sign the user back in if they sign out mid-refresh", async () => {
    let finish: () => void = () => undefined;
    const { auth, clock, storage } = setup({
      [REFRESH]: async () => {
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
        return { json: tokens(2) };
      },
    });
    const expired = jest.fn();
    auth.onEnded(expired);
    await signIn(auth);
    clock.now += 900_000;
    const pending = auth.refreshProfile();
    await Promise.resolve();
    await auth.signOut();
    finish();
    await expect(pending).rejects.toMatchObject({ kind: "unauthorized" });
    expect(storage.value).toBeNull();
    expect(expired).not.toHaveBeenCalled();
  });
});

describe("signing out", () => {
  it("tells the server and forgets the session", async () => {
    const { auth, calls, storage } = setup();
    await signIn(auth);
    await auth.signOut();
    expect(calls.at(-1)).toMatchObject({
      path: "/api/v1/auth/logout",
      token: "access-1",
    });
    expect(storage.value).toBeNull();
  });

  // The server only takes a sign-out with a token that still counts.
  it("ends the session on the server also after a long pause", async () => {
    const { auth, calls, clock, storage } = setup();
    await signIn(auth);
    clock.now += 3_600_000;
    await auth.signOut();
    expect(calls.slice(-2)).toMatchObject([
      { path: "/api/v1/auth/refresh", body: { refresh_token: "refresh-1" } },
      { path: "/api/v1/auth/logout", token: "access-2" },
    ]);
    expect(storage.value).toBeNull();
    expect(auth.currentUser()).toBeNull();
  });

  it("still signs out when the server cannot be reached", async () => {
    const { auth, storage } = setup({
      [LOGOUT]: () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await signIn(auth);
    await expect(auth.signOut()).resolves.toBeUndefined();
    expect(storage.value).toBeNull();
    await expect(auth.refreshProfile()).rejects.toMatchObject({
      kind: "unauthorized",
    });
  });
});

describe("someone else signs in on the same page", () => {
  const OTHER = { ...PROFILE, display_name: "Other", user_id: "user-2" };

  it("does not give them the answer to an earlier question", async () => {
    let answer: () => void = () => undefined;
    let isSlow = false;
    const { auth, storage } = setup({
      [LOGIN]: ({ body }) => ({ json: tokens(body?.email === "other@example.com" ? 9 : 1) }),
      [ME]: async ({ token }) => {
        if (token === "access-9") return { json: OTHER };
        if (isSlow) await new Promise<void>((resolve) => (answer = resolve));
        return { json: PROFILE };
      },
    });
    await signIn(auth);
    isSlow = true;
    const late = auth.refreshProfile();
    await Promise.resolve();
    await auth.signOut();
    await auth.signIn("other@example.com", "Synthetic1pass");
    answer();
    await expect(late).rejects.toMatchObject({ kind: "unauthorized" });
    expect(auth.currentUser()?.id).toBe("user-2");
    expect(JSON.parse(storage.value!)).toMatchObject({
      refreshToken: "refresh-9",
      user: { id: "user-2" },
    });
  });

  it("does not hand them the earlier person's token refresh", async () => {
    let answer: () => void = () => undefined;
    const { auth, clock } = setup({
      [LOGIN]: ({ body }) => ({ json: tokens(body?.email === "other@example.com" ? 9 : 1) }),
      [ME]: ({ token }) => ({ json: token === "access-1" ? PROFILE : OTHER }),
      [REFRESH]: async ({ body }) => {
        if (body?.refresh_token === "refresh-1") {
          await new Promise<void>((resolve) => (answer = resolve));
        }
        return { json: tokens(10) };
      },
    });
    await signIn(auth);
    clock.now += 900_000;
    const late = auth.refreshProfile();
    await Promise.resolve();
    await auth.signOut();
    await auth.signIn("other@example.com", "Synthetic1pass");
    await expect(auth.renew()).resolves.toBeUndefined();
    answer();
    await expect(late).rejects.toMatchObject({ kind: "unauthorized" });
    expect(auth.currentUser()?.id).toBe("user-2");
  });
});

it("keeps the new tokens when the profile changes while they are fetched", async () => {
  let answer: () => void = () => undefined;
  const { auth, storage } = setup({
    [REFRESH]: async () => {
      await new Promise<void>((resolve) => (answer = resolve));
      return { json: tokens(2) };
    },
    [ME]: () => ({ json: { ...PROFILE, display_name: storage.value ? "Renamed" : "First" } }),
  });
  await signIn(auth);
  const renewing = auth.renew();
  await auth.refreshProfile();
  answer();
  await renewing;
  // The server ends every session when an old refresh token comes back.
  expect(JSON.parse(storage.value!)).toMatchObject({
    refreshToken: "refresh-2",
    user: { displayName: "Renamed" },
  });
});

it("asks once more with the same token when the answer got lost", async () => {
  let asked = 0;
  const { auth, calls, clock } = setup({
    [REFRESH]: () => {
      asked += 1;
      if (asked === 1) throw new TypeError("Failed to fetch");
      return { json: tokens(2) };
    },
  });
  await signIn(auth);
  clock.now += 900_000;
  await expect(auth.refreshProfile()).resolves.toEqual(USER);
  const used = calls.filter(({ path }) => path.endsWith("/refresh")).map(({ body }) => body);
  expect(used).toEqual([{ refresh_token: "refresh-1" }, { refresh_token: "refresh-1" }]);
});
