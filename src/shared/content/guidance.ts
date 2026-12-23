/**
 * The words of each guided practice, shown and optionally read aloud.
 *
 * @description Lines are spread evenly over the session, leaving silence
 *   between them. They invite and never instruct someone to push through:
 *   turning attention inwards can be hard for people who have been through
 *   trauma, so each practice says early on that stopping is fine.
 */
const GUIDANCE: Readonly<Record<string, readonly string[]>> = {
  "monday-reset": [
    "Find a position that feels all right. Eyes open or closed, whichever you prefer.",
    "You can stop at any point. Nothing here has to be done well.",
    "Notice where your body meets the chair or the floor.",
    "Let one breath be a little slower than the last.",
    "Think of the days ahead. No need to plan them. Just notice what comes up first.",
    "Is there a feeling that goes with it? Give it a name, if one fits.",
    "Come back to the breath for a while.",
    "If you could give one thing your real attention this week, what would it be?",
    "And what could wait, without much harm?",
    "Picture doing that one thing, in an ordinary way, on an ordinary day.",
    "Let the picture go. Feel your feet.",
    "When you are ready, look around the room and take your time getting up.",
  ],
  "body-scan": [
    "Lie down or sit back. Let the surface underneath hold your weight.",
    "If any part of this is uncomfortable, skip it, or open your eyes.",
    "Bring your attention to your feet. Warm, cool, or nothing in particular.",
    "Move up to your calves and knees. Notice, without changing anything.",
    "Your thighs and hips. Let them be heavy.",
    "Your belly, rising and falling on its own.",
    "Your chest and back. Let the breath move there.",
    "Your hands. Let the fingers uncurl.",
    "Your arms and shoulders. If they are raised, let them drop.",
    "Your jaw. Leave a little space between your teeth.",
    "Your eyes and forehead. Let them soften.",
    "Feel the whole body at once, breathing.",
    "Move your fingers and toes. Come back when you like.",
  ],
  "loving-kindness": [
    "Settle in. Let your hands rest somewhere comfortable.",
    "Kindness cannot be forced. If the words feel hollow, that is fine. Just say them.",
    "Think of someone who is easy to care about. A friend, a child, a pet.",
    "In your mind, say to them: may you be safe.",
    "May you be well. May you have some ease today.",
    "Stay with them for a few breaths.",
    "Now, if it feels all right, turn the same words to yourself.",
    "May I be safe. May I be well. May I have some ease today.",
    "If that is hard, imagine a friend saying it to you.",
    "Now someone you hardly know. A neighbour, someone in a shop.",
    "May you be safe. May you be well.",
    "Let it widen, to anyone who is having a hard day.",
    "Come back to your own breath.",
    "Notice how you feel, whatever it is. Then carry on with your day.",
  ],
  noting: [
    "Sit so that you are comfortable and awake.",
    "In this practice you put a quiet word to whatever takes your attention.",
    "Start with the breath. In your mind, say: in. And: out.",
    "When a thought arrives, say: thinking. Then return to the breath.",
    "When you hear something, say: hearing.",
    "An itch or an ache: feeling.",
    "There is no wrong thing to notice.",
    "If something is too much, open your eyes and look at one steady thing.",
    "Use a light touch. One word, then let it pass.",
    "Planning. Remembering. Worrying. Each is just something the mind does.",
    "If you have been lost for a while, that counts too. Say: wandering. Begin again.",
    "Let the words go now. Sit with whatever is here.",
    "Take a fuller breath, and finish when you are ready.",
  ],
  "wind-down": [
    "Dim the lights if you can. You can do this in bed.",
    "There is nothing to get right. Falling asleep halfway is a good outcome.",
    "Let the day be over. Whatever is unfinished will still be there tomorrow.",
    "Breathe in gently. Let the breath out a little longer than it came in.",
    "And again. A slow breath out.",
    "Let your forehead smooth out, and your jaw loosen.",
    "Let your shoulders sink, and your arms grow heavy.",
    "Think of one small thing today that was all right. It can be very small.",
    "Let your legs be heavy, all the way to the feet.",
    "If your mind is busy, count breaths out, from ten down to one.",
    "If you lose count, start again anywhere.",
    "There is nothing else to do now. Rest.",
  ],
  "quick-reset": [
    "Stop where you are. Put both feet on the floor.",
    "Breathe out fully. Let the next breath come in by itself.",
    "Look around and find three things you can see.",
    "Listen for two things you can hear.",
    "Notice one thing you can feel against your skin.",
    "One more slow breath out. Then choose just the next thing to do.",
  ],
};

export const guidanceFor = (practiceId: string): readonly string[] =>
  GUIDANCE[practiceId] ?? [];

/** Which line is showing after `elapsed` of `length` seconds. */
export function lineAt(lines: readonly string[], elapsed: number, length: number): number {
  if (lines.length === 0) return -1;
  return Math.min(lines.length - 1, Math.floor((elapsed / length) * lines.length));
}
