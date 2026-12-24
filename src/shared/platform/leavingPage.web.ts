/** Holds on to a page while something on it is not saved. Loaded first by App.tsx. */

type OnBack = () => boolean;

/** More than one when something unsaved is open in two tabs of the app. */
const holding = new Set<OnBack>();
let isReturning = false;

// Listeners on the window run in the order they were added, and the navigator
// adds its own as soon as the app is drawn. This one has to be earlier: once
// the navigator knows of a step back, the page is gone.
window.addEventListener("popstate", (event) => {
  if (isReturning) {
    isReturning = false;
    event.stopImmediatePropagation();
  } else if ([...holding].some((ask) => ask())) {
    // The browser is on the page before already. Back to where we are.
    event.stopImmediatePropagation();
    isReturning = true;
    window.history.forward();
  }
});

const onClosing = (event: BeforeUnloadEvent): void => event.preventDefault();

/**
 * @param ask - called when the browser's Back button is used; true to stay
 * @returns lets go of the page
 */
export function holdPage(ask: OnBack): () => void {
  if (holding.size === 0) window.addEventListener("beforeunload", onClosing);
  holding.add(ask);
  return () => {
    holding.delete(ask);
    if (holding.size === 0) window.removeEventListener("beforeunload", onClosing);
  };
}
