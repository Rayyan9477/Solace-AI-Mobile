/**
 * A word from whoever runs Solace, e.g. on planned work.
 *
 * It is a file next to the app and not part of it, so it can be changed at any
 * time, and also reaches people whose browser opens a saved copy of the app.
 */
import { AppState, Platform } from "react-native";
import React from "react";

const CHECK_EVERY_MS = 10 * 60 * 1000;
const MAX_LENGTH = 300;

async function readStatus(): Promise<string | null> {
  const response = await fetch("/status.json", { cache: "no-store", credentials: "omit" });
  if (!response.ok) return null;
  const { message } = (await response.json()) as { message?: unknown };
  return typeof message === "string" && message.trim()
    ? message.trim().slice(0, MAX_LENGTH)
    : null;
}

export function useServiceStatus(): string | null {
  const [message, setMessage] = React.useState<string | null>(null);
  React.useEffect(() => {
    // A phone app has no address of its own to ask.
    if (Platform.OS !== "web") return undefined;
    let isMounted = true;
    const check = (): void => {
      readStatus().then(
        (now) => isMounted && setMessage(now),
        // Offline, or no such file: then the last word stands.
        () => undefined,
      );
    };
    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      isMounted = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return message;
}
