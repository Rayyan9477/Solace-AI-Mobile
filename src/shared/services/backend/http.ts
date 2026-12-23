/**
 * JSON-over-HTTP with a timeout and a small, closed set of failure kinds.
 *
 * @description Errors carry a kind and a status, never a request or response
 *   body: bodies here hold passwords, tokens and chat text, and errors end up
 *   in logs.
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

  constructor(kind: ApiErrorKind, status?: number) {
    super(status === undefined ? kind : `${kind} (${status})`);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

export type FetchLike = typeof fetch;

export interface JsonRequest {
  readonly method?: "GET" | "POST";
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
  { method = "GET", body, accessToken, timeoutMs = DEFAULT_TIMEOUT_MS }: JsonRequest = {},
): Promise<unknown> {
  const headers: Record<string, string> = { Accept: "application/json" };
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
      throw new ApiError(kindForStatus(response.status), response.status);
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
