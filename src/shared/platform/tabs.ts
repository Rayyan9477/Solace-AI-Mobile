/** Messages between this site's tabs. Null where there are none, as on phones. */
export function openTabChannel<T>(
  name: string,
  onMessage: (message: T) => void,
): { post: (message: T) => void; close: () => void } | null {
  if (typeof globalThis.BroadcastChannel === "undefined") return null;
  const channel = new BroadcastChannel(name);
  channel.onmessage = ({ data }: { data: T }) => onMessage(data);
  return { close: () => channel.close(), post: (message) => channel.postMessage(message) };
}
