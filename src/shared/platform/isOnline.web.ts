/** Whether the browser has a connection at all. */

/** @returns stops listening */
export function watchOnline(listener: (isOnline: boolean) => void): () => void {
  const report = (): void => listener(navigator.onLine);
  report();
  window.addEventListener("online", report);
  window.addEventListener("offline", report);
  return () => {
    window.removeEventListener("online", report);
    window.removeEventListener("offline", report);
  };
}
