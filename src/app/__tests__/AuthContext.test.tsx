/**
 * AuthProvider in each backend mode. The global mock of AuthContext is lifted
 * so the real provider runs.
 */
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { ApiError, getBackend } from "../../shared/services/backend";
import { AuthProvider, useAuth } from "../AuthContext";

jest.unmock("../AuthContext");
jest.mock("../AuthContext", () => jest.requireActual("../AuthContext"));
jest.mock("../../shared/services/backend", () => ({
  ...jest.requireActual("../../shared/services/backend"),
  getBackend: jest.fn(),
}));

const USER = { id: "user-1", email: "e@example.com", displayName: "Tester" };
const CREDENTIALS = { email: "e@example.com", password: "Synthetic1pass" };
const mockGetBackend = getBackend as jest.Mock;

function remote(overrides: Record<string, unknown> = {}) {
  let expire: (reason: string) => void = () => undefined;
  const auth = {
    restore: jest.fn().mockResolvedValue(null),
    refreshProfile: jest.fn().mockResolvedValue(USER),
    signIn: jest.fn().mockResolvedValue(USER),
    signOut: jest.fn().mockResolvedValue(undefined),
    currentUser: jest.fn(() => USER),
    onEnded: jest.fn((listener: (reason: string) => void) => {
      expire = listener;
      return () => undefined;
    }),
    ...overrides,
  };
  const account = {
    changePassword: jest.fn().mockResolvedValue(true),
    deleteAccount: jest.fn().mockResolvedValue(undefined),
    hasRequiredConsents: jest.fn().mockResolvedValue(true),
    recordConsents: jest.fn().mockResolvedValue(undefined),
    register: jest.fn().mockResolvedValue(true),
    updateDisplayName: jest.fn(),
  };
  const conversations = { clear: jest.fn().mockResolvedValue(undefined) };
  mockGetBackend.mockReturnValue({ account, auth, conversations, mode: "remote" });
  return { account, auth, conversations, expire: () => expire("expired") };
}

async function mount() {
  const view = renderHook(() => useAuth(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    ),
  });
  await waitFor(() => expect(view.result.current.isLoading).toBe(false));
  return view.result;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("remote mode", () => {
  it("ignores a signed-in flag left behind by the demo", async () => {
    await AsyncStorage.setItem(
      "@solace/auth_state",
      JSON.stringify({ isAuthenticated: true, hasCompletedOnboarding: true }),
    );
    remote();
    const auth = await mount();
    expect(auth.current.isAuthenticated).toBe(false);
  });

  it("signs in with the server's user", async () => {
    remote();
    const auth = await mount();
    await act(async () => {
      await expect(auth.current.signIn(CREDENTIALS)).resolves.toEqual({
        ok: true,
      });
    });
    expect(auth.current).toMatchObject({ isAuthenticated: true, user: USER });
  });

  it.each([
    ["unauthorized", /don't match/],
    ["network", /can't reach/],
    ["timeout", /can't reach/],
    ["rate_limited", /too many/i],
    ["server", /isn't working/],
  ] as const)("stays signed out and explains a %s failure", async (kind, copy) => {
    remote({ signIn: jest.fn().mockRejectedValue(new ApiError(kind)) });
    const auth = await mount();
    await act(async () => {
      const result = await auth.current.signIn(CREDENTIALS);
      expect(result).toEqual({
        ok: false,
        mayNeedConfirming: kind === "unauthorized",
        mustConfirmEmail: false,
        message: expect.stringMatching(copy),
      });
    });
    expect(auth.current.isAuthenticated).toBe(false);
  });

  it("opens a saved session without waiting for, or needing, the network", async () => {
    remote({
      restore: jest.fn().mockResolvedValue(USER),
      refreshProfile: jest.fn().mockRejectedValue(new ApiError("network")),
    });
    const auth = await mount();
    expect(auth.current).toMatchObject({ isAuthenticated: true, user: USER });
  });

  it("opens at once when the agreements have to be asked for, and does not ask twice", async () => {
    let answer: (agreed: boolean) => void = () => undefined;
    const { account } = remote({ restore: jest.fn().mockResolvedValue(USER) });
    account.hasRequiredConsents.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const auth = await mount();
    expect(auth.current).toMatchObject({
      hasConsented: false,
      isAuthenticated: true,
      isCheckingConsent: true,
    });
    await act(async () => answer(true));
    expect(auth.current).toMatchObject({ hasConsented: true, isCheckingConsent: false });
  });

  it("does not turn back into the last person when their answer comes late", async () => {
    let answer: (user: typeof USER) => void = () => undefined;
    const OTHER = { displayName: "Other", email: "o@example.com", id: "user-2" };
    remote({
      refreshProfile: jest.fn(() => new Promise((resolve) => (answer = resolve))),
      restore: jest.fn().mockResolvedValue(USER),
      signIn: jest.fn().mockResolvedValue(OTHER),
    });
    const auth = await mount();
    act(() => auth.current.signOut());
    await act(async () => void (await auth.current.signIn(CREDENTIALS)));
    await act(async () => answer(USER));
    expect(auth.current.user).toEqual(OTHER);
  });

  it("signs out and says so when the server ends the session", async () => {
    const { expire } = remote({ restore: jest.fn().mockResolvedValue(USER) });
    const auth = await mount();
    act(() => expire());
    expect(auth.current).toMatchObject({
      isAuthenticated: false,
      sessionExpired: true,
      user: null,
    });
  });

  it("does not repeat onboarding after signing out and back in", async () => {
    remote();
    const auth = await mount();
    await act(async () => void (await auth.current.signIn(CREDENTIALS)));
    act(() => auth.current.completeOnboarding());
    act(() => auth.current.signOut());
    expect(auth.current).toMatchObject({
      isAuthenticated: false,
      sessionExpired: false,
    });
    await act(async () => void (await auth.current.signIn(CREDENTIALS)));
    expect(auth.current.hasCompletedOnboarding).toBe(true);
  });
});

it("tells an unconfirmed address apart from an account that is shut", async () => {
  const { auth } = remote();
  const result = await mount();
  for (const [code, mustConfirmEmail] of [["EMAIL_NOT_VERIFIED", true], [undefined, false]] as const) {
    auth.signIn.mockRejectedValueOnce(new ApiError("forbidden", 403, false, code));
    await act(async () =>
      expect(await result.current.signIn(CREDENTIALS)).toMatchObject({ mustConfirmEmail, ok: false }),
    );
  }
});

describe("creating an account", () => {
  const NEW = { ...CREDENTIALS, displayName: "Tester" };

  it("signs in at once where addresses need no confirming", async () => {
    remote();
    const result = await mount();
    await act(async () =>
      expect(await result.current.signUp(NEW)).toEqual({ status: "signedIn" }),
    );
    expect(result.current.isAuthenticated).toBe(true);
  });

  it.each([
    ["the address must be confirmed first", new ApiError("forbidden", 403, false, "EMAIL_NOT_VERIFIED")],
    ["it already had an account with another password", new ApiError("unauthorized", 401)],
  ])("gives one answer, not two, when %s", async (_case, refusal) => {
    remote({ signIn: jest.fn().mockRejectedValue(refusal) });
    const result = await mount();
    await act(async () =>
      expect(await result.current.signUp(NEW)).toEqual({ status: "checkInbox" }),
    );
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("leaves the link in the first email alone, where addresses must be confirmed", async () => {
    const { account, auth } = remote();
    account.register.mockResolvedValue(false);
    const result = await mount();
    await act(async () =>
      expect(await result.current.signUp(NEW)).toEqual({ status: "checkInbox" }),
    );
    expect(auth.signIn).not.toHaveBeenCalled();
  });

  it("does not send anyone to an inbox when nothing was created", async () => {
    const { account, auth } = remote();
    account.register.mockRejectedValue(new ApiError("server", 503));
    const result = await mount();
    await act(async () =>
      expect(await result.current.signUp(NEW)).toMatchObject({ status: "failed" }),
    );
    expect(auth.signIn).not.toHaveBeenCalled();
  });
});

describe("consent", () => {
  it("is asked for once, then remembered on this device", async () => {
    const { account } = remote({ restore: jest.fn().mockResolvedValue(USER) });
    account.hasRequiredConsents.mockResolvedValue(false);
    const first = await mount();
    expect(first.current.hasConsented).toBe(false);
    await act(async () => void (await first.current.acceptConsents({ crisisContact: true })));
    expect(first.current.hasConsented).toBe(true);
    expect(account.recordConsents).toHaveBeenCalledWith({ crisisContact: true });

    const second = await mount();
    expect(second.current.hasConsented).toBe(true);
    expect(account.hasRequiredConsents).toHaveBeenCalledTimes(1);
  });

  it("is not assumed when the server cannot be asked, or did not record it", async () => {
    const { account } = remote({ restore: jest.fn().mockResolvedValue(USER) });
    account.hasRequiredConsents.mockRejectedValue(new ApiError("network"));
    account.recordConsents.mockRejectedValue(new ApiError("network"));
    const result = await mount();
    expect(result.current.hasConsented).toBe(false);
    await act(async () =>
      expect(await result.current.acceptConsents({ crisisContact: false })).toMatchObject({
        ok: false,
      }),
    );
    expect(result.current.hasConsented).toBe(false);
  });
});

describe("deleting the account", () => {
  it("erases this device only after the server agreed", async () => {
    const { account, conversations } = remote({ restore: jest.fn().mockResolvedValue(USER) });
    const erase = jest.fn().mockResolvedValue(undefined);
    account.deleteAccount.mockRejectedValueOnce(new ApiError("unauthorized", 401));
    const result = await mount();
    await act(async () =>
      expect(await result.current.deleteAccount("wrong", erase)).toEqual({
        message: "That isn't your current password. Please try again.",
        ok: false,
      }),
    );
    expect(erase).not.toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(true);

    await act(async () => void (await result.current.deleteAccount("right", erase)));
    expect(erase).toHaveBeenCalledTimes(1);
    expect(conversations.clear).toHaveBeenCalledWith("user-1");
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.sessionNotice).toMatch(/deleted/);
  });
});

it("asks to sign in again when the password changed but the session ended", async () => {
  const { account } = remote({ restore: jest.fn().mockResolvedValue(USER) });
  account.changePassword.mockResolvedValue(false);
  const result = await mount();
  await act(async () => void (await result.current.changePassword("a", "b")));
  expect(result.current.isAuthenticated).toBe(false);
  expect(result.current.sessionNotice).toMatch(/sign in with the new one/);
});

it("never lets a misconfigured build act as the demo", async () => {
  mockGetBackend.mockReturnValue({ mode: "misconfigured", reason: "x" });
  const auth = await mount();
  await act(async () => {
    expect((await auth.current.signIn(CREDENTIALS)).ok).toBe(false);
  });
  expect(auth.current.isAuthenticated).toBe(false);
});

it("keeps demo mode working as before", async () => {
  mockGetBackend.mockReturnValue({ mode: "demo" });
  const auth = await mount();
  await act(async () => void (await auth.current.signIn(CREDENTIALS)));
  expect(auth.current).toMatchObject({
    isAuthenticated: true,
    mode: "demo",
    user: null,
  });
  expect(await AsyncStorage.getItem("@solace/auth_state")).toContain(
    '"isAuthenticated":true',
  );
});

it("says that newer agreements need a newer app, instead of something vague", async () => {
  const { account } = remote();
  const auth = await mount();
  await act(async () => void (await auth.current.signIn(CREDENTIALS)));
  account.recordConsents.mockRejectedValue(
    new ApiError("rejected", 400, false, "CONSENT_VERSION_MISMATCH"),
  );
  await act(async () => {
    await expect(auth.current.acceptConsents({ crisisContact: false })).resolves.toEqual({
      message: expect.stringMatching(/newer version/),
      ok: false,
    });
  });
});
