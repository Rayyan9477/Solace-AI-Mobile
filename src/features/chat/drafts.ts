/**
 * What someone is writing to Solace and has not sent yet, so that it is still
 * there after signing in again or coming back to the page. In memory only:
 * never on disk, never in an address.
 */
interface Draft {
  typed: string;
  /** Sent, but it never arrived. */
  failed: string[];
}

const drafts = new Map<string, Draft>();
let owner: string | undefined;

const draftOf = (account: string, conversation = ""): Draft => {
  const key = JSON.stringify([account, conversation]);
  const draft = drafts.get(key) ?? { failed: [], typed: "" };
  drafts.set(key, draft);
  return draft;
};

export function keepDraft(account: string, conversation: string | undefined, typed: string): void {
  draftOf(account, conversation).typed = typed;
}

/**
 * What goes back into the field: first what did not arrive, then the rest.
 * @param lastSaid - the person's last message in the history: what is there did
 *   arrive, and only the answer was lost
 */
export function takeDraft(account: string, conversation?: string, lastSaid?: string): string {
  const draft = draftOf(account, conversation);
  const missing = draft.failed.filter((text) => text !== lastSaid);
  draft.typed = [...missing, draft.typed].filter(Boolean).join("\n");
  draft.failed = [];
  return draft.typed;
}

/**
 * For a message on its way. It holds on to its own draft, so that an answer
 * arriving after `forgetDrafts` brings nothing back.
 */
export function onItsWay(
  account: string,
  conversation: string | undefined,
  text: string,
): { sent: () => void; failed: () => void } {
  const draft = draftOf(account, conversation);
  const drop = (): void => {
    draft.failed = draft.failed.filter((one) => one !== text);
  };
  return {
    failed: () => {
      drop();
      draft.failed.push(text);
    },
    sent: drop,
  };
}

/** Signing out by choice. */
export function forgetDrafts(): void {
  drafts.clear();
  owner = undefined;
}

/** Someone signed in. Nothing of another person stays. */
export function draftsBelongTo(account: string): void {
  if (owner !== undefined && owner !== account) drafts.clear();
  owner = account;
}
