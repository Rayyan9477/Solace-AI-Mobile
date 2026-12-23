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
  let expire: () => void = () => undefined;
  const auth = {
    restore: jest.fn().mockResolvedValue(null),
    refreshProfile: jest.fn().mockResolvedValue(USER),
    signIn: jest.fn().mockResolvedValue(USER),
    signOut: jest.fn().mockResolvedValue(undefined),
    currentUser: jest.fn(() => USER),
    onExpired: jest.fn((listener: () => void) => {
      expire = listener;
      return () => undefined;
    }),
    ...overrides,
  };
  mockGetBackend.mockReturnValue({ mode: "remote", auth });
  return { auth, expire: () => expire() };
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
