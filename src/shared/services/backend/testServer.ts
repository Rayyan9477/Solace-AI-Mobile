/**
 * Scripted stand-in for `fetch`, for the backend client tests.
 *
 * Payloads in the tests are copied from the real services at backend commit
 * 1a720d35, with ids shortened.
 */

export interface RecordedCall {
  readonly method: string;
  readonly path: string;
  readonly token: string | null;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: Record<string, unknown> | undefined;
}

export type Handler = (call: RecordedCall) => {
  status?: number;
  json?: unknown;
  text?: string;
} | Promise<{ status?: number; json?: unknown; text?: string }>;

export function createTestServer(routes: Record<string, Handler>): {
  fetchImpl: typeof fetch;
  calls: RecordedCall[];
  count: (route: string) => number;
} {
  const calls: RecordedCall[] = [];
  const fetchImpl = (async (input: string, init: RequestInit = {}) => {
    const headers = (init.headers ?? {}) as Record<string, string>;
    const call: RecordedCall = {
      method: init.method ?? "GET",
      path: input.replace(/^https?:\/\/[^/]+/, ""),
      headers,
      token: headers.Authorization?.replace("Bearer ", "") ?? null,
      body: init.body ? JSON.parse(init.body as string) : undefined,
    };
    calls.push(call);
    const handler = routes[`${call.method} ${call.path.split("?")[0]}`];
    if (!handler) throw new TypeError("Failed to fetch");
    const { status = 200, json, text } = await handler(call);
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => text ?? JSON.stringify(json),
    } as Response;
  }) as unknown as typeof fetch;

  return {
    fetchImpl,
    calls,
    count: (route) =>
      calls.filter((c) => `${c.method} ${c.path.split("?")[0]}` === route)
        .length,
  };
}
