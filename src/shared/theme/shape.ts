/**
 * How round things are. What lies inside something else is less round than it,
 * about by the space between them, so that the two curves run side by side.
 */
export const shape = {
  /** Small marks: a day in the calendar, a bar in a chart. */
  mark: 8,
  /** What lies on a card: an icon's tile, a small picture. */
  tile: 12,
  /** Fields, and speech bubbles. */
  field: 16,
  card: 24,
  /** Dialogs, and pictures as wide as the page. */
  sheet: 32,
  /** Buttons, chips, and everything round. */
  pill: 999,
} as const;
