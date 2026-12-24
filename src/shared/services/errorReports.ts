/**
 * Tells whoever runs Solace that something broke, and nothing about anybody.
 *
 * Error messages can quote what someone wrote, so they are never sent. What is
 * sent: which operation, the kind of error, and the places in our own files.
 * Without an address at build time nothing is sent at all.
 */
import { Platform } from "react-native";

import { APP_VERSION } from "../platform/version";
import {
  logSilentFailure,
  setSilentFailureReporter,
  type SilentFailureReport,
} from "../utils/logSilentFailure";
import { ApiError, type ApiErrorKind } from "./backend/http";

/** One fault can repeat without end; ten different ones say enough. */
const MAX_REPORTS = 10;
const MAX_PLACES = 8;

export interface ErrorReport {
  readonly app: "solace";
  readonly version: string;
  readonly platform: string;
  readonly operation: string;
  readonly kind: string;
  /** e.g. "/_expo/static/js/web/index-0a1b.js:12:3456" */
  readonly places: readonly string[];
}

/** Part of everyday use, and nothing anyone could repair. */
const EVERYDAY: readonly ApiErrorKind[] = ["network", "unauthorized", "forbidden", "rate_limited"];

/** That someone was in a crisis is nobody's business here, not even as a code. */
const isWorthReporting = (error: unknown): boolean =>
  !(error instanceof ApiError) || !(error.crisis || EVERYDAY.includes(error.kind));

/** Only these characters, so that no sentence fits into it. */
const asWord = (value: unknown, fallback: string): string =>
  typeof value === "string" && /^[\w.:()/-]{1,60}$/.test(value) ? value : fallback;

function kindOf(error: unknown): string {
  if (error instanceof ApiError) {
    return asWord(["ApiError", error.kind, error.status, error.code].filter(Boolean).join(":"), "ApiError");
  }
  return error instanceof Error ? asWord(error.name, "Error") : typeof error;
}

function placesOf(error: unknown): string[] {
  const stack = error instanceof Error ? (error.stack ?? "") : "";
  // The rest of a line, and the first one above all, can hold the message.
  return [...stack.matchAll(/(?:\/_expo\/static\/[\w./-]+|index\.\w+\.bundle|main\.jsbundle):\d+:\d+/g)]
    .slice(0, MAX_PLACES)
    .map(([place]) => place);
}

export const describeError = ({ error, operation }: SilentFailureReport): ErrorReport => ({
  app: "solace",
  kind: kindOf(error),
  operation: asWord(operation, "unknown"),
  places: placesOf(error),
  platform: Platform.OS,
  version: APP_VERSION,
});

export const errorReportsUrl = (): string | null => {
  const url = process.env.EXPO_PUBLIC_SOLACE_ERROR_REPORT_URL?.trim() ?? "";
  return url.startsWith("https://") ? url : null;
};

/** Errors nobody caught. Those someone did catch come through the same way. */
function watchUncaught(): void {
  if (Platform.OS === "web") {
    window.addEventListener("error", ({ error }) => logSilentFailure("uncaught", error));
    window.addEventListener("unhandledrejection", ({ reason }) =>
      logSilentFailure("unhandledRejection", reason),
    );
    return;
  }
  const { ErrorUtils } = globalThis as {
    ErrorUtils?: {
      getGlobalHandler(): (error: unknown, isFatal?: boolean) => void;
      setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void;
    };
  };
  const before = ErrorUtils?.getGlobalHandler();
  ErrorUtils?.setGlobalHandler((error, isFatal) => {
    logSilentFailure("uncaught", error);
    before?.(error, isFatal);
  });
}

export function startErrorReports(url: string | null = errorReportsUrl()): void {
  if (!url) return;
  const sent = new Set<string>();
  setSilentFailureReporter((failure) => {
    if (!isWorthReporting(failure.error)) return;
    const body = JSON.stringify(describeError(failure));
    if (sent.has(body) || sent.size >= MAX_REPORTS) return;
    sent.add(body);
    fetch(url, {
      body,
      credentials: "omit",
      // Plain text needs no permission from the receiver, and its answer is not read.
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      keepalive: true,
      method: "POST",
      mode: "no-cors",
    }).catch(() => undefined);
  });
  watchUncaught();
}
