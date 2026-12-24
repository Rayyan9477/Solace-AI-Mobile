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
import { Text } from "react-native";

import type { MoodLevel } from "../../../shared/components/primitives";
import { Modal } from "../../../shared/components/molecules/overlays/Modal";
import { useTheme } from "../../../shared/theme/useTheme";

import { JournalDashboardScreen } from "../../../features/journal/screens/JournalDashboardScreen";
import { JournalEntryDetailScreen } from "../../../features/journal/screens/JournalEntryDetailScreen";
import { TextJournalComposerScreen } from "../../../features/journal/screens/TextJournalComposerScreen";
import type {
  JournalEntry as ScreenJournalEntry,
  JournalMoodHue,
} from "../../../features/journal/screens/JournalDashboardScreen";
import type { JournalEntry as DetailJournalEntry } from "../../../features/journal/screens/JournalEntryDetailScreen";
import { ScreenSkeleton } from "../../../shared/components/primitives/ScreenSkeleton";
import { keepStorage } from "../../../shared/platform/keepStorage";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { EmptyStateScreen } from "../../../features/errors/screens/EmptyStateScreen";
import { countStreak, localDateKey } from "../../../shared/utils/dates";
import { useRepositories } from "../../providers/RepositoryProvider";
import { useStoredData } from "../useStoredData";
import type { JournalEntry } from "../../../shared/data/types";

const Stack = createNativeStackNavigator<JournalStackParamList>();

/** How many entries the journal opens with. */
const RECENT_ENTRIES = 10;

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

const EMPTY_DRAFT: Draft = { body: "", hashtags: [], moodLevel: null, title: "" };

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
  "TextJournalComposer" | "CreateJournalEntry" | "EditJournalEntry"
>): React.ReactElement {
  const { journal, isReady } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const { palette } = useTheme();
  const editingId = (route.params as any)?.entryId as string | undefined;
  const [draft, setDraft] = useState<Draft>({
    ...EMPTY_DRAFT,
    // A suggested prompt becomes the title, which can still be changed.
    title: (route.params as any)?.prompt ?? "",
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
  /** What is stored already, so that closing only asks when something is lost. */
  const stored = React.useRef("");
  const [isAsking, setIsAsking] = useState(false);
  /** Pressed twice is still one entry. */
  const isSaving = React.useRef(false);
  const [hydrated, setHydrated] = useState(!editingId);

  React.useEffect(() => {
    if (!isReady || !editingId) return;
    let cancelled = false;
    void (async () => {
      const existing = await journal.byId(editingId);
      if (cancelled) return;
      if (existing) {
        change({
          body: existing.body,
          hashtags: existing.hashtags ? Array.from(existing.hashtags) : [],
          moodLevel: (existing.moodLevel as MoodLevel | undefined) ?? null,
          title: existing.title ?? "",
        });
        stored.current = existing.body;
      }
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [change, editingId, isReady, journal]);

  const handleClose = (): void => {
    const { body } = latest.current;
    if (body.trim().length > 0 && body !== stored.current) setIsAsking(true);
    else navigation.goBack();
  };

  const handleSave = React.useCallback(() => {
    const { body, hashtags, moodLevel, title } = latest.current;
    // An empty body is not a failed save — there is nothing to keep, so close
    // as before. Anything the user typed, we either persist or hold on to.
    if (body.trim().length === 0) {
      navigation.goBack();
      return;
    }
    const entry = {
      title: title.trim().length > 0 ? title.trim() : undefined,
      body: body.trim(),
      moodLevel: moodLevel ?? undefined,
      hashtags: hashtags.length > 0 ? hashtags : undefined,
    };
    if (isSaving.current) return;
    isSaving.current = true;
    void (async () => {
      try {
        if (editingId) {
          await journal.update(editingId, entry);
        } else {
          await journal.create(entry);
        }
        keepStorage();
        navigation.goBack();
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
  }, [editingId, journal, navigation, reportWriteFailure]);

  if (!hydrated) {
    return (
      <ScreenSkeleton testID="journal-composer-skeleton" />
    );
  }

  return (
    <>
      <TextJournalComposerScreen
        title={draft.title}
        onTitleChange={(title) => change({ title })}
        body={draft.body}
        onBodyChange={(body) => change({ body })}
        moodLevel={draft.moodLevel}
        onMoodLevelChange={(moodLevel) => change({ moodLevel })}
        hashtags={draft.hashtags}
        onHashtagsChange={(hashtags) => change({ hashtags })}
        onClose={handleClose}
        onSave={handleSave}
        onCrisisDetected={() => {
          // Classifier tripwire — open the root-mounted crisis modal.
          // Save is not blocked; modal is additive overlay.
          navigation
            .getParent<NavigationProp<RootStackParamList>>()
            ?.navigate("CrisisModal", { screen: "CrisisSupport" });
        }}
      />
      <Modal
        visible={isAsking}
        isAlert
        testID="discard-dialog"
        title="Leave without saving?"
        onDismiss={() => setIsAsking(false)}
        actions={[
          {
            label: "Don't save",
            onPress: () => {
              setIsAsking(false);
              navigation.goBack();
            },
            variant: "secondary",
          },
          {
            label: "Keep writing",
            onPress: () => setIsAsking(false),
            variant: "primary",
          },
        ]}
      >
        <Text style={{ color: palette.warm[200] }}>What you wrote will be gone.</Text>
      </Modal>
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
  const [showAll, setShowAll] = useState(false);
  const entries = useStoredData(({ journal }) => journal.list({ limit: 1000 }));

  if (!entries) {
    return (
      <ScreenSkeleton testID="journal-dashboard-skeleton" />
    );
  }

  if (entries.length === 0) {
    return (
      <EmptyStateScreen
        headerTitle="Journal"
        onPromptPress={(prompt) =>
          navigation.navigate("CreateJournalEntry", { prompt })
        }
        onCta={() => navigation.navigate("CreateJournalEntry")}
        testID="journal-empty"
      />
    );
  }

  const shown = showAll ? entries : entries.slice(0, RECENT_ENTRIES);

  return (
    <JournalDashboardScreen
      entries={shown.map(toScreenEntry)}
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
        shown.length < entries.length ? () => setShowAll(true) : undefined
      }
      onEntryPress={(id) =>
        navigation.navigate("JournalEntryDetail", { entryId: id })
      }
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
      <EmptyStateScreen
        headerTitle="Journal"
        bracketLabel="Not found"
        headline={{ first: "This entry", second: "isn't here." }}
        subtitle="It may have been deleted, or written on another device. Entries stay on the device they were written on."
        prompts={[]}
        ctaLabel="Back to journal"
        onCta={() => navigation.navigate("JournalList")}
        testID="journal-entry-missing"
      />
    );
  }

  return (
    <JournalEntryDetailScreen
      entry={toDetailEntry(entry)}
      onBack={() => navigation.goBack()}
      onEdit={() =>
        navigation.navigate("EditJournalEntry", {
          entryId: entry.id,
        })
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

const HUE_BY_LEVEL: Record<number, JournalMoodHue> = {
  1: "lavender",
  2: "lavender",
  3: "peach",
  4: "sage",
  5: "aurora",
};

function toScreenEntry(entry: JournalEntry): ScreenJournalEntry {
  const date = new Date(entry.createdAt);
  const { moodLevel } = entry;
  return {
    id: entry.id,
    date: formatRelativeDate(date),
    mood: moodLevel ? MOOD_LABELS[moodLevel] : undefined,
    moodHue: (moodLevel && HUE_BY_LEVEL[moodLevel]) || "aurora",
    title: entry.title ?? "Untitled",
    preview: entry.body.slice(0, 120),
  };
}

function toDetailEntry(entry: JournalEntry): DetailJournalEntry {
  const date = new Date(entry.createdAt);
  return {
    id: entry.id,
    date: date.toLocaleDateString(),
    time: date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    moodLevel: entry.moodLevel,
    moodLabel: entry.moodLevel ? MOOD_LABELS[entry.moodLevel] : undefined,
    title: entry.title ?? "Untitled",
    paragraphs: entry.body.split(/\n\n+/),
    tags: entry.hashtags ? Array.from(entry.hashtags) : [],
    wordCount: entry.body.trim().split(/\s+/).filter(Boolean).length,
    readMinutes: Math.max(1, Math.round(entry.body.length / 600)),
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

function formatRelativeDate(date: Date): string {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const ms = date.getTime();
  if (ms >= startOfToday) return "Today";
  if (ms >= startOfToday - 86_400_000) return "Yesterday";
  return date.toLocaleDateString();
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
      <Stack.Screen name="TextJournalComposer" component={TextJournalComposerScreenAdapter} />
    </Stack.Navigator>
  );
}
