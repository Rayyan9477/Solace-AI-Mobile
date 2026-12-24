import React from "react";

/**
 * A name for a gradient that no other drawing has.
 *
 * Browsers take the first element of that name in the whole document. When it
 * is on a page underneath, which is hidden, nothing is painted at all.
 */
export function useSvgId(name: string): string {
  // `url(#…)` does not take the colons.
  return `${name}-${React.useId().replace(/[^\w-]/g, "")}`;
}
