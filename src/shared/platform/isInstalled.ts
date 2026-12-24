/** Opened from its own icon, not in a browser tab. */
export const isInstalled = (): boolean =>
  globalThis.matchMedia?.("(display-mode: standalone)").matches ?? false;
