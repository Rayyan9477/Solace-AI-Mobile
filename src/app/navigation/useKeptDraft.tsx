/**
 * Keeps what is being written with the diary itself, for when the browser drops
 * the tab, the battery is empty or another tab finds the session ended.
 */
import React from "react";

import { Toast } from "../../shared/components/molecules/feedback/Toast";
import type { DraftKind } from "../../shared/data/repositories/DraftRepository";
import { logSilentFailure } from "../../shared/utils/logSilentFailure";
import { useRepositories } from "../providers/RepositoryProvider";

/** Often enough to lose a sentence at most, seldom enough not to slow typing down. */
const KEEP_EVERY_MS = 2000;

interface Options<T> {
  readonly kind: DraftKind;
  /** The entry being changed. Without it, this is a new one. */
  readonly id?: string;
  readonly draft: T;
  /** There is something that is not saved. */
  readonly isDirty: boolean;
  /** What is stored already is on the page, so a draft of it can go on top. */
  readonly isReady: boolean;
  /** Puts the draft of last time on the page. Gets whatever was kept, unchecked. */
  readonly bringBack: (kept: Partial<Record<keyof T, unknown>>) => void;
}

interface KeptDraft {
  /** Saved, or thrown away on purpose. */
  readonly forget: () => void;
  /** Says that something was brought back. Has to be rendered. */
  readonly notice: React.ReactElement;
}

export function useKeptDraft<T extends object>(options: Options<T>): KeptDraft {
  const { draft, id, isReady, kind } = options;
  const { drafts, isReady: hasDiary } = useRepositories();
  const [wasBroughtBack, setWasBroughtBack] = React.useState(false);
  /** The draft of last time has been looked for. */
  const [hasLooked, setHasLooked] = React.useState(false);
  const latest = React.useRef(options);
  latest.current = options;
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const isOver = React.useRef(false);

  React.useEffect(() => {
    if (!hasDiary || !isReady || hasLooked) return;
    void drafts.read(kind, id).then(
      (kept) => {
        setHasLooked(true);
        // Whoever types faster than the diary opens wants what they typed.
        if (!kept || typeof kept !== "object" || isOver.current || latest.current.isDirty) return;
        latest.current.bringBack(kept as Partial<Record<keyof T, unknown>>);
        setWasBroughtBack(true);
      },
      (error: unknown) => logSilentFailure("drafts.read", error),
    );
  }, [drafts, hasDiary, hasLooked, id, isReady, kind]);

  React.useEffect(() => {
    if (!hasLooked || isOver.current || timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = undefined;
      if (isOver.current) return;
      const now = latest.current;
      drafts
        .keep(kind, now.isDirty ? now.draft : null, id)
        .catch((error: unknown) => logSilentFailure("drafts.keep", error));
    }, KEEP_EVERY_MS);
  }, [draft, drafts, hasLooked, id, kind]);

  React.useEffect(() => () => clearTimeout(timer.current), []);

  const forget = React.useCallback(() => {
    isOver.current = true;
    clearTimeout(timer.current);
    drafts.keep(kind, null, id).catch((error: unknown) => logSilentFailure("drafts.keep", error));
  }, [drafts, id, kind]);

  const notice = (
    <Toast
      visible={wasBroughtBack}
      testID="draft-back-toast"
      variant="info"
      position="bottom"
      message="Here is what you were writing. It was not saved yet."
      onDismiss={() => setWasBroughtBack(false)}
    />
  );
  return { forget, notice };
}
