/**
 * What people agree to before using Solace.
 *
 * @description DRAFT. These describe what the app does today, in plain words,
 *   and were not written or reviewed by a lawyer. The approved text has to
 *   replace them before real users are invited. A change to the text needs a
 *   new version, here (`CONSENT_VERSION`) and on the server together, so that
 *   people are asked again.
 */
export interface LegalDocument {
  readonly id: "terms" | "privacy" | "companion";
  readonly title: string;
  /** One sentence, shown next to the checkbox. */
  readonly summary: string;
  readonly sections: readonly { readonly heading: string; readonly text: string }[];
}

export const LEGAL_DOCUMENTS: readonly LegalDocument[] = [
  {
    id: "companion",
    title: "About your AI companion",
    summary:
      "Solace is an AI, not a therapist, and not an emergency service.",
    sections: [
      {
        heading: "You are talking to an AI",
        text: "Replies are written by software. They can be wrong, or miss something a person would notice. Solace does not diagnose, prescribe, or replace care from a professional.",
      },
      {
        heading: "In an emergency",
        text: "Solace cannot call for help on your behalf. If you or someone else may be in danger, call your local emergency number. In the US you can call or text 988 at any time.",
      },
      {
        heading: "When a message sounds like a crisis",
        text: "Messages are checked automatically for signs that you may be in danger. If something is found, Solace shows you ways to reach a person, and the care team behind this pilot may be alerted. The check can miss things, and it can be wrong.",
      },
    ],
  },
  {
    id: "privacy",
    title: "Privacy",
    summary: "What is kept, where, and who can see it.",
    sections: [
      {
        heading: "On your device",
        text: "Moods, journal entries, sleep, practices, thought records and your emergency contact are kept on this device only. Clearing your browser's data or removing the app erases them. Anyone who can open Solace on this device while you are signed in can read them.",
      },
      {
        heading: "On our servers",
        text: "Your name, email address, the choices you make here, and your conversations with Solace are sent to and kept on our servers. Conversations are processed by an AI service to write the replies.",
      },
      {
        heading: "Your choices",
        text: "You can export or delete what is on this device in Settings at any time. You can delete your account there too. That does not yet erase past conversations from our servers; to have them removed, contact the person who invited you to the pilot. Some records, such as these agreements, may have to be kept for a time by law.",
      },
    ],
  },
  {
    id: "terms",
    title: "Terms of use",
    summary: "This is a pilot. Things can change or stop working.",
    sections: [
      {
        heading: "A pilot",
        text: "Solace is being tested. Features may change, and the service may be unavailable at times. Please do not depend on it as your only support.",
      },
      {
        heading: "Your account",
        text: "Use your own account, keep your password to yourself, and do not use Solace to harm or impersonate anyone.",
      },
      {
        heading: "Leaving",
        text: "You can stop at any time and delete your account in Settings.",
      },
    ],
  },
];
