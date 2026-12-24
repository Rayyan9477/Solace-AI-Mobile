/** Several tabs with one session, on one pretend browser. */
import { createAuthSession, type AuthSession } from "./authSession";
import { createTestServer } from "./testServer";
import { createWebTokenStorage, type WebEnvironment } from "./webTokenStorage";

const area = (start: Record<string, string> = {}) => {
  const values = new Map(Object.entries(start));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    removeItem: (key: string) => void values.delete(key),
    setItem: (key: string, value: string) => void values.set(key, value),
    values,
  };
};
type Area = ReturnType<typeof area>;

function browser() {
  const local = area();
  const channels: NonNullable<WebEnvironment["channel"]>[] = [];
  let last: Promise<unknown> = Promise.resolve();
  const request = (_name: string, work: () => Promise<unknown>) => {
    const result = last.then(work);
    last = result.catch(() => undefined);
    return result;
  };
  /** `session` of the tab it was duplicated from, if any. */
  const openTab = (from?: Area) => {
    const session = area(Object.fromEntries(from?.values ?? []));
    const channel: NonNullable<WebEnvironment["channel"]> = {
      onmessage: null,
      postMessage: (data) =>
        channels
          .filter((other) => other !== channel)
          .forEach((other) => queueMicrotask(() => other.onmessage?.({ data }))),
    };
    channels.push(channel);
    const storage = createWebTokenStorage({
      channel,
      local: () => local,
      locks: { request } as never,
      session: () => session,
    });
    return { session, storage };
  };
  return { local, openTab };
}

/** Like the backend: a refresh token that comes back ends everything. */
function server() {
  let current = 0;
  let isRevoked = false;
  const issue = (user: string) => ({
    access_token: `access-${user}-${(current += 1)}`,
    expires_in: 900,
    refresh_token: `refresh-${user}-${current}`,
  });
  const used = new Set<string>();
  const test = createTestServer({
    "GET /api/v1/users/me": ({ token }) => {
      const user = token!.split("-")[1]!;
      return { json: { display_name: user, email: `${user}@example.com`, user_id: user } };
    },
    "POST /api/v1/auth/login": ({ body }) => ({ json: issue(String(body?.email)) }),
    "POST /api/v1/auth/logout": () => ({ status: 204 }),
    "POST /api/v1/auth/refresh": async ({ body }) => {
      const token = String(body?.refresh_token);
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (used.has(token)) isRevoked = true;
      used.add(token);
      return isRevoked ? { json: {}, status: 401 } : { json: issue(token.split("-")[1]!) };
    },
  });
  return { ...test, isRevoked: () => isRevoked };
}

const clock = { now: 1_000_000 };
const open = (tab: { storage: ReturnType<typeof createWebTokenStorage> }, fetchImpl: typeof fetch) =>
  createAuthSession({
    fetchImpl,
    now: () => clock.now,
    storage: tab.storage,
    userServiceUrl: "http://users.test",
  });
const settle = () => new Promise((resolve) => setTimeout(resolve, 1));
const ended = (auth: AuthSession) => {
  const listener = jest.fn();
  auth.onEnded(listener);
  return listener;
};

beforeEach(() => {
  clock.now = 1_000_000;
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

it("ends with the tab, unless asked to stay", async () => {
  const { local, openTab } = browser();
  const { fetchImpl } = server();
  await open(openTab(), fetchImpl).signIn("ann", "x", { keep: false });
  expect(local.values.size).toBe(0);
  await expect(open(openTab(), fetchImpl).restore()).resolves.toBeNull();

  await open(openTab(), fetchImpl).signIn("ann", "x", { keep: true });
  await expect(open(openTab(), fetchImpl).restore()).resolves.toMatchObject({ id: "ann" });
});

it.each([
  ["kept on the device", true],
  ["in a duplicated tab", false],
])("asks for new tokens once when it is shared: %s", async (_name, keep) => {
  const { openTab } = browser();
  const { fetchImpl, count, isRevoked } = server();
  const first = openTab();
  const one = open(first, fetchImpl);
  await one.signIn("ann", "x", { keep });
  const two = open(openTab(keep ? undefined : first.session), fetchImpl);
  await two.restore();

  clock.now += 900_000;
  await Promise.all([one.refreshProfile(), two.refreshProfile()]);
  expect(count("POST /api/v1/auth/refresh")).toBe(1);

  await settle();
  clock.now += 900_000;
  await two.refreshProfile();
  await settle();
  await one.refreshProfile();
  expect(count("POST /api/v1/auth/refresh")).toBe(2);
  expect(isRevoked()).toBe(false);
});

it("signing out ends it in every tab, and nothing is left", async () => {
  const { local, openTab } = browser();
  const { fetchImpl } = server();
  const one = open(openTab(), fetchImpl);
  await one.signIn("ann", "x", { keep: true });
  const two = open(openTab(), fetchImpl);
  await two.restore();
  const listener = ended(two);
  await one.signOut();
  await settle();
  expect(listener).toHaveBeenCalledWith("signedOutElsewhere");
  expect(two.currentUser()).toBeNull();
  expect(local.values.size).toBe(0);
});

it("never continues as someone who signed in on another tab", async () => {
  const { local, openTab } = browser();
  const { fetchImpl } = server();
  const one = open(openTab(), fetchImpl);
  const two = open(openTab(), fetchImpl);
  await one.signIn("ann", "x", { keep: true });
  await two.signIn("bob", "x", { keep: true });
  const listener = ended(one);
  clock.now += 900_000;
  await expect(one.refreshProfile()).rejects.toMatchObject({ kind: "unauthorized" });
  expect(listener).toHaveBeenCalledWith("signedOutElsewhere");
  // And leaving does not sign the other one out.
  await one.signOut();
  expect(JSON.parse(local.getItem("solace.session")!).user.id).toBe("bob");
  await expect(two.refreshProfile()).resolves.toMatchObject({ id: "bob" });
});
