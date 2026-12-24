/**
 * Journal Stack Navigator
 * @description Navigation stack for mental health journal feature screens.
 *
 * Sprint 4 (prototype v4.2): slimmed to JournalList, CreateJournalEntry,
 * EditJournalEntry, JournalEntryDetail, TextJournalComposer.
 * VoiceJournalRecording, JournalCalendar, and JournalInsights were deleted.
 *
 * Sprint 11: dashboard + detail + composer routes wired to the SQLite-backed
 * journal repository. Reads use `useEffect` hydration with a SkeletonShimmer
 * fallback while `isReady === false`; the composer persists each new entry
 * via `journal.create()` (or `journal.update()` when editing) before
 * navigating back.
 *
 * Phase 1.6: the composer no longer closes on a failed save. It used to run
 * `persist().finally(goBack)` around a bare `catch {}`, so a rejected write
 * dismissed the screen and destroyed the draft — the most damaging of the ten
 * swallowed writes, because the text was the user's own.
 */

import React, { useState } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { NavigationProp } from "@react-navigation/native";
import type {
  JournalStackParamList,
  RootStackParamList,
} from "../../../shared/types/navigation";

import type { MoodLevel } from "../../../shared/components/primitives";
import { Toast } from "../../../shared/components/molecules/feedback/Toast";

import { JournalDashboardScreen } from "../../../features/journal/screens/JournalDashboardScreen";
import { JournalEntryDetailScreen } from "../../../features/journal/screens/JournalEntryDetailScreen";
import { TextJournalComposerScreen } from "../../../features/journal/screens/TextJournalComposerScreen";
import type {
  JournalEntry as ScreenJournalEntry,
} from "../../../features/journal/screens/JournalDashboardScreen";
import type { JournalEntry as DetailJournalEntry } from "../../../features/journal/screens/JournalEntryDetailScreen";
import { ScreenSkeleton } from "../ScreenSkeleton";
import { confirmSaved } from "../../../shared/platform/confirmSaved";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { DEFAULT_PROMPTS } from "../../../features/errors/screens/EmptyStateScreen";
import { countStreak, formatDay, localDateKey } from "../../../shared/utils/dates";
import { useRepositories } from "../../providers/RepositoryProvider";
import { ConfirmDelete } from "../ConfirmDelete";
import { MissingPage } from "../MissingPage";
import { useCrisisCheck } from "../useCrisisCheck";
import { useStoredData } from "../useStoredData";
import { useUnsavedGuard } from "../useUnsavedGuard";
import type { JournalEntry } from "../../../shared/data/types";

const Stack = createNativeStackNavigator<JournalStackParamList>();

/** How many entries the journal opens with. */
const RECENT_ENTRIES = 10;
/** How many more at a time. All of them at once would take seconds to draw. */
const MORE_ENTRIES = 50;

const MOOD_LABELS: Record<number, string> = {
  1: "Struggling",
  2: "Down",
  3: "Neutral",
  4: "Content",
  5: "Overjoyed",
};

interface Draft {
  readonly title: string;
  readonly body: string;
  readonly moodLevel: MoodLevel | null;
  readonly hashtags: string[];
}

/** Spaces at the ends and the order of tags are no change worth asking about. */
const isSameDraft = (a: Draft, b: Draft): boolean =>
  a.title.trim() === b.title.trim() &&
  a.body.trim() === b.body.trim() &&
  a.moodLevel === b.moodLevel &&
  [...a.hashtags].sort().join("\n") === [...b.hashtags].sort().join("\n");

const EMPTY_DRAFT: Draft = { body: "", hashtags: [], moodLevel: null, title: "" };

/** Often enough to lose a sentence at most, seldom enough not to slow typing down. */
const KEEP_EVERY_MS = 2000;

/**
 * Keeps what is being written with the diary itself, for when the browser drops
 * the tab, the battery is empty or another tab finds the session ended.
 *
 * @param isReady - the stored entry is there, so a draft of it can go on top
 */
function useKeptDraft(
  draft: Draft,
  stored: Draft,
  change: (part: Partial<Draft>) => void,
  editingId: string | undefined,
  isReady: boolean,
): { readonly forget: () => void; readonly seen: () => void; readonly wasBroughtBack: boolean } {
  const { journal, isReady: hasDiary } = useRepositories();
  const [wasBroughtBack, setWasBroughtBack] = useState(false);
  const latest = React.useRef({ draft, stored });
  latest.current = { draft, stored };
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  /** The draft of last time has been looked for. */
  const [hasLooked, setHasLooked] = useState(false);
  const isOver = React.useRef(false);

  React.useEffect(() => {
    if (!hasDiary || !isReady || hasLooked) return;
    void journal.draft(editingId).then(
      (kept) => {
        setHasLooked(true);
        const now = latest.current;
        // Whoever types faster than the diary opens wants what they typed.
        if (!kept || isOver.current || !isSameDraft(now.draft, now.stored)) return;
        const back = { ...kept, hashtags: [...kept.hashtags] };
        if (isSameDraft(back, now.stored)) return;
        change(back);
        setWasBroughtBack(true);
      },
      (error: unknown) => logSilentFailure("journal.draft", error),
    );
  }, [change, editingId, hasDiary, hasLooked, isReady, journal]);

  React.useEffect(() => {
    if (!hasDiary || !hasLooked || isOver.current || timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = undefined;
      if (isOver.current) return;
      const now = latest.current;
      journal
        .keepDraft(isSameDraft(now.draft, now.stored) ? null : now.draft, editingId)
        .catch((error: unknown) => logSilentFailure("journal.keepDraft", error));
    }, KEEP_EVERY_MS);
  }, [draft, editingId, hasDiary, hasLooked, journal]);

  React.useEffect(() => () => clearTimeout(timer.current), []);

  const forget = React.useCallback(() => {
    isOver.current = true;
    clearTimeout(timer.current);
    journal
      .keepDraft(null, editingId)
      .catch((error: unknown) => logSilentFailure("journal.keepDraft", error));
  }, [editingId, journal]);

  return { forget, seen: () => setWasBroughtBack(false), wasBroughtBack };
}

/**
 * Composer adapter — owns local draft state and persists via the repo on
 * save. Edit mode hydrates the draft from the repository when given a route
 * param `entryId`.
 */
function TextJournalComposerScreenAdapter({
  navigation,
  route,
}: NativeStackScreenProps<
  JournalStackParamList,
  "CreateJournalEntry" | "EditJournalEntry"
>): React.ReactElement {
  const { journal, isReady } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const editingId = (route.params as any)?.entryId as string | undefined;
  const [draft, setDraft] = useState<Draft>({
    ...EMPTY_DRAFT,
    // A suggested prompt becomes the title, which can still be changed.
    // Only ours: an address can hold anything, also words put into someone's mouth.
    title: DEFAULT_PROMPTS.find((one) => one === (route.params as any)?.prompt) ?? "",
  });
  /**
   * The newest text, also before the page has been drawn with it. Pressing
   * "Save" right after typing would otherwise save what was there before.
   */
  const latest = React.useRef(draft);
  const change = React.useCallback((part: Partial<Draft>): void => {
    latest.current = { ...latest.current, ...part };
    setDraft(latest.current);
  }, []);
  /** What is stored already, so that leaving only asks when something is lost. */
  const [stored, setStored] = useState<Draft>(draft);
  const [createdAt, setCreatedAt] = useState<number>();
  const [isMissing, setIsMissing] = useState(false);
  const [hydrated, setHydrated] = useState(!editingId);
  const [isTooEmpty, setIsTooEmpty] = useState(false);
  const { check, openSupport } = useCrisisCheck(navigation);
  const { forget, seen, wasBroughtBack } = useKeptDraft(draft, stored, change, editingId, hydrated);
  const { dialog, leave } = useUnsavedGuard(navigation, !isSameDraft(draft, stored), () => {
    const holdsBack = check(latest.current.title, latest.current.body);
    if (!holdsBack) forget();
    return holdsBack;
  });
  /** Pressed twice is still one entry. */
  const isSaving = React.useRef(false);
  React.useEffect(() => {
    if (!isReady || !editingId) return;
    let cancelled = false;
    void (async () => {
      const existing = await journal.byId(editingId);
      if (cancelled) return;
      if (existing) {
        const saved: Draft = {
          body: existing.body,
          hashtags: existing.hashtags ? Array.from(existing.hashtags) : [],
          moodLevel: (existing.moodLevel as MoodLevel | undefined) ?? null,
          title: existing.title ?? "",
        };
        change(saved);
        setStored(saved);
        setCreatedAt(existing.createdAt);
      } else {
        setIsMissing(true);
      }
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [change, editingId, isReady, journal]);

  const handleSave = React.useCallback(() => {
    const { body, hashtags, moodLevel, title } = latest.current;
    if (body.trim().length === 0 && title.trim().length === 0) {
      if (isSameDraft(latest.current, stored)) navigation.goBack();
      else setIsTooEmpty(true);
      return;
    }
    const entry = { body: body.trim(), hashtags };
    if (isSaving.current) return;
    isSaving.current = true;
    void (async () => {
      try {
        if (editingId) {
          await journal.update(editingId, { ...entry, moodLevel, title: title.trim() || null });
        } else {
          await journal.create({
            ...entry,
            moodLevel: moodLevel ?? undefined,
            title: title.trim() || undefined,
          });
        }
        forget();
        confirmSaved();
        leave();
      } catch (error) {
        isSaving.current = false;
        // The draft only exists in this component's state. Closing the screen
        // — which the old `.finally(goBack)` did unconditionally — is what
        // actually lost the entry; the toast alone would not have saved it.
        reportWriteFailure({
          operation: editingId ? "journal.update" : "journal.create",
          error,
          message:
            "We couldn't save this entry. It's still here — try again in a moment.",
          // Never log the body: it is the most sensitive text in the app.
          context: { editing: Boolean(editingId) },
        });
      }
    })();
  }, [editingId, forget, journal, leave, navigation, reportWriteFailure, stored]);

  if (!hydrated) {
    return (
      <ScreenSkeleton testID="journal-composer-skeleton" />
    );
  }
  if (isMissing) return <EntryMissing onBack={() => navigation.navigate("JournalList", undefined, { pop: true })} />;

  return (
    <>
      <TextJournalComposerScreen
        isEditing={Boolean(editingId)}
        dateLabel={createdAt ? formatDay(createdAt) : undefined}
        title={draft.title}
        onTitleChange={(title) => change({ title })}
        body={draft.body}
        onBodyChange={(body) => change({ body })}
        moodLevel={draft.moodLevel}
        onMoodLevelChange={(moodLevel) => change({ moodLevel })}
        hashtags={draft.hashtags}
        onHashtagsChange={(hashtags) => change({ hashtags })}
        onClose={() => navigation.goBack()}
        onSave={handleSave}
        // Saving goes on underneath.
        onCrisisDetected={openSupport}
      />
      {dialog}
      <Toast
        visible={wasBroughtBack}
        testID="draft-back-toast"
        variant="info"
        position="bottom"
        message="Here is what you were writing. It was not saved yet."
        onDismiss={seen}
      />
      <Toast
        visible={isTooEmpty}
        testID="entry-empty-toast"
        variant="info"
        position="bottom"
        message="Write a title or a few words first. There is nothing to save yet."
        onDismiss={() => setIsTooEmpty(false)}
      />
      {failureToast}
    </>
  );
}

/** Adapter — wires JournalDashboard navigation to in-stack routes. */
function JournalDashboardScreenAdapter({
  navigation,
}: NativeStackScreenProps<
  JournalStackParamList,
  "JournalList"
>): React.ReactElement {
  const [shownCount, setShownCount] = useState(RECENT_ENTRIES);
  const entries = useStoredData(({ journal }) => journal.list());

  if (!entries) {
    return (
      <ScreenSkeleton testID="journal-dashboard-skeleton" />
    );
  }

  const shown = entries.slice(0, shownCount);

  return (
    <JournalDashboardScreen
      entries={shown.map(toScreenEntry)}
      prompts={DEFAULT_PROMPTS}
      onPromptPress={(prompt) => navigation.navigate("CreateJournalEntry", { prompt })}
      entryCount={entries.length}
      streakDays={countStreak(entries.map((entry) => entry.createdAt))}
      moodTrend={toMoodTrend(entries)}
      onSearch={() =>
        navigation
          .getParent<NavigationProp<RootStackParamList>>()
          ?.navigate("SearchModal", { screen: "SearchResults" })
      }
      onCompose={() => navigation.navigate("CreateJournalEntry")}
      onViewAll={
        shown.length < entries.length
          ? () => setShownCount((count) => count + MORE_ENTRIES)
          : undefined
      }
      onEntryPress={(id) =>
        navigation.navigate("JournalEntryDetail", { entryId: id })
      }
    />
  );
}

function EntryMissing({ onBack }: { onBack: () => void }): React.ReactElement {
  return (
    <MissingPage
      what="This entry"
      back="Back to journal"
      onBack={onBack}
      testID="journal-entry-missing"
    />
  );
}

/** Adapter — hydrates a journal entry by id and renders its detail view. */
function JournalEntryDetailScreenAdapter({
  navigation,
  route,
}: NativeStackScreenProps<
  JournalStackParamList,
  "JournalEntryDetail"
>): React.ReactElement {
  const entryId = route.params?.entryId;
  const { journal } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const [isDeleting, setIsDeleting] = useState(false);
  const found = useStoredData(
    async ({ journal }) => ({
      entry: entryId ? await journal.byId(entryId) : null,
    }),
    entryId,
  );

  if (!found) {
    return (
      <ScreenSkeleton testID="journal-detail-skeleton" />
    );
  }
  const { entry } = found;
  if (!entry) {
    return (
<EntryMissing onBack={() => navigation.navigate("JournalList", undefined, { pop: true })} />
    );
  }

  const remove = async (): Promise<void> => {
    setIsDeleting(false);
    try {
      await journal.delete(entry.id);
      navigation.navigate("JournalList", undefined, { pop: true });
    } catch (error) {
      reportWriteFailure({
        operation: "journal.delete",
        error,
        message: "We couldn't delete this entry. Please try again.",
      });
    }
  };

  return (
    <>
      <JournalEntryDetailScreen
        entry={toDetailEntry(entry)}
        onBack={() => navigation.goBack()}
        onEdit={() =>
          navigation.navigate("EditJournalEntry", {
            entryId: entry.id,
          })
        }
        onDelete={() => setIsDeleting(true)}
      />
      <ConfirmDelete
        visible={isDeleting}
        title="Delete this entry?"
        onKeep={() => setIsDeleting(false)}
        onDelete={() => void remove()}
      />
      {failureToast}
    </>
  );
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

/** "Today", "Yesterday", or the day in full words. */
function dayInWords(time: number): string {
  const short = formatDay(time);
  if (short === "Today" || short === "Yesterday") return short;
  const date = new Date(time);
  return date.toLocaleDateString([], {
    day: "numeric",
    month: "long",
    weekday: "long",
    ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }),
  });
}

function toScreenEntry(entry: JournalEntry): ScreenJournalEntry {
  const { moodLevel } = entry;
  return {
    id: entry.id,
    date: dayInWords(entry.createdAt),
    mood: moodLevel ? MOOD_LABELS[moodLevel] : undefined,
    moodLevel,
    title: entry.title ?? "Untitled",
    preview: entry.body.slice(0, 120),
  };
}

function toDetailEntry(entry: JournalEntry): DetailJournalEntry {
  const date = new Date(entry.createdAt);
  const wordCount = entry.body.trim().split(/\s+/).filter(Boolean).length;
  return {
    id: entry.id,
    date: dayInWords(entry.createdAt),
    time: date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    moodLevel: entry.moodLevel,
    moodLabel: entry.moodLevel ? MOOD_LABELS[entry.moodLevel] : undefined,
    title: entry.title ?? "Untitled",
    paragraphs: entry.body.split(/\n\n+/),
    tags: entry.hashtags ? Array.from(entry.hashtags) : [],
    wordCount,
    // A title alone takes no minute to read.
    readMinutes: wordCount === 0 ? 0 : Math.max(1, Math.round(entry.body.length / 600)),
  };
}

const TREND_DAYS = 30;
const DAY_MS = 86_400_000;

/** Average mood per day for the past 30 days; nothing with fewer than two. */
function toMoodTrend(
  entries: readonly JournalEntry[],
): React.ComponentProps<typeof JournalDashboardScreen>["moodTrend"] {
  const start = Date.now() - TREND_DAYS * DAY_MS;
  const byDay = new Map<string, { time: number; levels: number[] }>();
  for (const { createdAt, moodLevel } of entries) {
    if (!moodLevel || createdAt < start) continue;
    const key = localDateKey(createdAt);
    const day = byDay.get(key) ?? { time: createdAt, levels: [] };
    day.levels.push(moodLevel);
    byDay.set(key, day);
  }
  const days = [...byDay.values()].sort((a, b) => a.time - b.time);
  const first = days[0];
  const last = days[days.length - 1];
  if (!first || !last || first === last) return undefined;
  const label = (time: number): string =>
    new Date(time).toLocaleDateString([], { day: "numeric", month: "short" });
  return {
    points: days.map(({ time, levels }) => ({
      x: (time - first.time) / (last.time - first.time),
      y: (levels.reduce((sum, level) => sum + level, 0) / levels.length - 1) / 4,
    })),
    startLabel: label(first.time),
    endLabel: label(last.time),
  };
}

export function JournalStack(): React.ReactElement {
  return (
    <Stack.Navigator
      initialRouteName="JournalList"
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="JournalList" component={JournalDashboardScreenAdapter} />
      <Stack.Screen name="CreateJournalEntry" component={TextJournalComposerScreenAdapter} />
      <Stack.Screen name="EditJournalEntry" component={TextJournalComposerScreenAdapter} />
      <Stack.Screen name="JournalEntryDetail" component={JournalEntryDetailScreenAdapter} />
    </Stack.Navigator>
  );
}
