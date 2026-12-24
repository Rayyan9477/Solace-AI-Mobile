/** Only browsers have pages that can be left. See `leavingPage.web.ts`. */
export function holdPage(_ask: () => boolean): () => void {
  return () => undefined;
}
