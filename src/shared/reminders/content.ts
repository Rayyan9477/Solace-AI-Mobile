/** What reminders say. The notification may be read on a locked phone. */
import type { IconTileHue } from "../components/primitives";
import type { ReminderKind } from "./reminders";

export interface ReminderContent {
  /** In settings and in the inbox. */
  readonly title: string;
  readonly description: string;
  readonly iconName: string;
  readonly hue: IconTileHue;
  /** Shown by the phone or browser, where anyone may see it. */
  readonly notification: string;
}

export const REMINDER_CONTENT: Readonly<Record<ReminderKind, ReminderContent>> = {
  journal: {
    description: "A sentence is enough.",
    hue: "lavender",
    iconName: "book-open",
    notification: "A quiet moment for yourself?",
    title: "Write in your journal",
  },
  mood: {
    description: "How are you, right now?",
    hue: "sage",
    iconName: "heart",
    notification: "Got a minute to check in?",
    title: "Check in",
  },
  practice: {
    description: "Two minutes count too.",
    hue: "aurora",
    iconName: "wind",
    notification: "Time for a short break?",
    title: "Take a short practice",
  },
  sleep: {
    description: "Give yourself time to slow down before bed.",
    hue: "peach",
    iconName: "moon",
    notification: "The day is winding down.",
    title: "Wind down",
  },
};
