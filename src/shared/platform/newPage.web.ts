/**
 * Takes the keyboard and the screen reader along to a new page.
 *
 * In a browser they would stay on what was pressed, which is gone, and start
 * over at the top of the document. Now they go on from the page's heading.
 */
const HEADING = "h1, h2, [role=heading]";

export function startAtHeading(): void {
  // The new page is not there yet.
  setTimeout(() => {
    const active = document.activeElement;
    // A field that asked for it, or a dialog, has it already.
    const isLost = !active || active === document.body || !active.checkVisibility();
    if (!isLost) return;
    const dialogs = [...document.querySelectorAll<HTMLElement>("[role=dialog]")];
    const page = dialogs.filter((one) => one.checkVisibility()).pop() ?? document;
    const heading = [...page.querySelectorAll<HTMLElement>(HEADING)].find(
      (one) => one.checkVisibility() && !one.closest("[aria-hidden=true]"),
    );
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, 350);
}
