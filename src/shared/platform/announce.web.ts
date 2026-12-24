/**
 * Says something to a screen reader, without moving anyone anywhere.
 *
 * React Native for the web has no way to do this. A part of the page that is
 * read out when it changes does: it has to be there before its words are.
 */
let region: HTMLElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

export function announce(words: string): void {
  if (!region?.isConnected) {
    region = document.createElement("div");
    region.setAttribute("aria-live", "polite");
    region.dataset.testid = "announcements";
    region.style.cssText =
      "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:pre";
    document.body.append(region);
  }
  const { current } = { current: region };
  current.textContent = "";
  // The same words twice are only heard twice when they were gone in between.
  clearTimeout(timer);
  timer = setTimeout(() => {
    current.textContent = words;
    // Heard by then. Whoever reads through the page should not meet it again.
    timer = setTimeout(() => {
      current.textContent = "";
    }, 10_000);
  }, 100);
}
