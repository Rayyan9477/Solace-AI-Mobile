/**
 * Whether someone looked for help a short while ago. Then nothing praises them
 * for a streak. Kept as long as the app is open, and nowhere else.
 */
const RECENT_MS = 2 * 60 * 60 * 1000;

let lastAt = -Infinity;

export const noteHelpOpened = (): void => {
  lastAt = Date.now();
};
export const wasHelpOpened = (since = Date.now() - RECENT_MS): boolean => lastAt >= since;
