/**
 * JSON-over-HTTP with a timeout and a small, closed set of failure kinds.
 *
 * @description Errors carry a kind and a status, never a request or response
 *   body: bodies here hold passwords, tokens and chat text, and errors end up
 *   in logs. Two things are kept from a failed response: the server's error
 *   code, and whether it saw a crisis in the message it refused.
 *
 * @module shared/services/backend
 */

export type ApiErrorKind =
  | "network"
  | "timeout"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "rejected"
  | "server"
  | "invalid_response";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  /** The server refused the message but recognised a crisis in it. */
  readonly crisis: boolean;
  /** The server's own name for the problem, e.g. `CONSENT_REQUIRED`. */
  readonly code?: string;
  /** How long the server asks to wait, if it says. */
  readonly retryAfterSeconds?: number;

  constructor(
    kind: ApiErrorKind,
    status?: number,
    crisis = false,
    code?: string,
    retryAfterSeconds?: number,
  ) {
    super(status === undefined ? kind : `${kind} (${status})`);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.crisis = crisis;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export type FetchLike = typeof fetch;

export interface JsonRequest {
  readonly method?: "GET" | "POST" | "PUT" | "DELETE";
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly accessToken?: string;
  readonly timeoutMs?: number;
}

export const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Send a request and return the parsed body (`undefined` for 204).
 *
 * @throws {ApiError} for every failure
 */
export async function requestJson(
  fetchImpl: FetchLike,
  url: string,
  {
    method = "GET",
    body,
    accessToken,
    headers: extraHeaders,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  }: JsonRequest = {},
): Promise<unknown> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...extraHeaders,
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const controller = new AbortController();
  let timedOut = false;
  // Covers reading the body too: a response that stalls half way through is
  // the same dead end for the user as one that never starts.
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      const { crisis, code } = await readRefusal(response);
      throw new ApiError(
        kindForStatus(response.status),
        response.status,
        crisis,
        code,
        retryAfter(response),
      );
    }
    if (response.status === 204) return undefined;
    const text = await response.text();
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new ApiError("invalid_response", response.status);
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(timedOut ? "timeout" : "network");
  } finally {
    clearTimeout(timer);
  }
}

/** Browsers hide the header unless the server allows it to be read. */
function retryAfter(response: Response): number | undefined {
  const seconds = Number(response.headers?.get("Retry-After") ?? NaN);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}

/** "a few seconds", "about a minute" or "about 5 minutes". */
export function describeWait(error: ApiError, usual: string): string {
  const { retryAfterSeconds: seconds } = error;
  if (seconds === undefined) return usual;
  if (seconds <= 20) return "a few seconds";
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "about a minute" : `about ${minutes} minutes`;
}

/** Never throws: an unreadable body must not hide the status. */
async function readRefusal(
  response: Response,
): Promise<{ crisis: boolean; code?: string }> {
  try {
    const body: unknown = JSON.parse(await response.text());
    if (typeof body !== "object" || body === null) return { crisis: false };
    return { code: errorCode(body), crisis: hasCrisisObject(body) };
  } catch {
    return { crisis: false };
  }
}

/** Only a constant-looking code: anything else could be part of a message. */
function errorCode(body: object): string | undefined {
  const { error, detail } = body as { error?: unknown; detail?: unknown };
  for (const part of [error, detail]) {
    if (typeof part !== "object" || part === null) continue;
    const { code } = part as { code?: unknown };
    if (typeof code === "string" && /^[A-Z][A-Z_]{2,40}$/.test(code)) return code;
  }
  return undefined;
}

/** The server sends a `crisis` object only when it wants resources shown. */
export function hasCrisisObject(body: object): boolean {
  const { crisis } = body as { crisis?: unknown };
  return typeof crisis === "object" && crisis !== null;
}

function kindForStatus(status: number): ApiErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 429) return "rate_limited";
  return status >= 500 ? "server" : "rejected";
}

/** Narrow to a plain object, or fail as an invalid response. */
export function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ApiError("invalid_response");
  }
  return value as Record<string, unknown>;
}

/** Read a required, non-blank string field. */
export function stringField(
  record: Record<string, unknown>,
  key: string,
): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ApiError("invalid_response");
  }
  return value;
}
