/**
 * Reminders in a browser.
 *
 * @description A browser cannot be told to show something at a given time.
 *   Without a server that sends pushes, reminders only appear while a Solace
 *   tab is open, so {@link worksWhenClosed} is false and the page says so.
 */
import { REMINDER_CONTENT } from "./content";
import { REMINDER_KINDS, type Reminder, type ReminderKind } from "./reminders";

export type DeliveryPermission = "granted" | "denied" | "undecided" | "unsupported";

export const worksWhenClosed = false;

const isSupported = (): boolean => typeof Notification !== "undefined";
const toPermission = (value: NotificationPermission): DeliveryPermission =>
  value === "default" ? "undecided" : value;

export const getPermission = async (): Promise<DeliveryPermission> =>
  isSupported() ? toPermission(Notification.permission) : "unsupported";

export const askPermission = async (): Promise<DeliveryPermission> =>
  isSupported() ? toPermission(await Notification.requestPermission()) : "unsupported";

export const schedule = async (_reminders: readonly Reminder[]): Promise<void> => undefined;
export const cancelAll = async (): Promise<void> => undefined;

const listeners = new Set<(kind: ReminderKind) => void>();

export async function showNow(id: string, kind: ReminderKind): Promise<void> {
  if ((await getPermission()) !== "granted") return;
  // The tag makes the browser replace rather than repeat it.
  const options = { body: REMINDER_CONTENT[kind].notification, data: { kind }, tag: id };
  // Phones only accept notifications from a service worker.
  const worker = await navigator.serviceWorker?.getRegistration();
  if (worker) {
    await worker.showNotification("Solace", options);
    return;
  }
  const notification = new Notification("Solace", options);
  notification.onclick = () => {
    window.focus();
    notification.close();
    listeners.forEach((listener) => listener(kind));
  };
}

/** @returns stops listening */
export function onOpened(listener: (kind: ReminderKind) => void): () => void {
  // Sent by `public/sw.js` when one of its notifications is clicked.
  const onMessage = ({ data }: MessageEvent): void => {
    if (data?.type !== "reminder-opened") return;
    const kind = REMINDER_KINDS.find((candidate) => candidate === data.kind);
    if (kind) listener(kind);
  };
  listeners.add(listener);
  navigator.serviceWorker?.addEventListener("message", onMessage);
  return () => {
    listeners.delete(listener);
    navigator.serviceWorker?.removeEventListener("message", onMessage);
  };
}
