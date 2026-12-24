/** Finishing a conversation: see `SessionSummaryScreen`. */
import React from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { NavigationProp } from "@react-navigation/native";

import {
  SessionSummaryScreen,
  type SummaryRow,
} from "../../../features/chat/screens/SessionSummaryScreen";
import type { SessionFacts } from "../../../features/chat/session";
import type { MoodLevel } from "../../../shared/components/primitives";
import type { MindfulSessionType } from "../../../shared/data/types";
import { confirmSaved } from "../../../shared/platform/confirmSaved";
import type { ChatStackParamList, RootStackParamList } from "../../../shared/types/navigation";
import { formatDay } from "../../../shared/utils/dates";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { useRepositories } from "../../providers/RepositoryProvider";
import { ScreenSkeleton } from "../ScreenSkeleton";
import { wasHelpOpened } from "../../recentCrisis";
import { useAccountProfile } from "../useAccountProfile";
import { useCrisisCheck } from "../useCrisisCheck";
import { useStoredData } from "../useStoredData";
import { useUnsavedGuard } from "../useUnsavedGuard";

/**
 * Kept here for as long as the app is open, and nowhere else: whether someone
 * was in a crisis has no place in an address or on a disk.
 */
const finished = new Map<string, SessionFacts>();

export function finishSession(
  navigation: Pick<NavigationProp<ChatStackParamList>, "navigate">,
  conversationId: string,
  facts: SessionFacts,
): void {
  finished.set(conversationId, facts);
  navigation.navigate("SessionSummary", { conversationId });
}

const PRACTICES: Readonly<
  Record<MindfulSessionType, Pick<SummaryRow, "hue" | "iconName" | "label">>
> = {
  "body-scan": { hue: "lavender", iconName: "waves", label: "Body scan" },
  breathing: { hue: "sage", iconName: "wind", label: "Breathing" },
  meditation: { hue: "lavender", iconName: "sparkles", label: "Guided practice" },
  sound: { hue: "aurora", iconName: "waves", label: "Sounds" },
};

const minutesLabel = (ms: number): string => `${Math.max(1, Math.round(ms / 60_000))} min`;

export function SessionSummaryRoute({
  navigation,
  route,
}: NativeStackScreenProps<ChatStackParamList, "SessionSummary">): React.ReactElement {
  const { conversationId } = route.params ?? {};
  const [facts] = React.useState(() => finished.get(conversationId ?? ""));
  const { journal, mood: moods } = useRepositories();
  const profile = useAccountProfile();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const { check, openSupport } = useCrisisCheck(navigation);
  const [mood, setMood] = React.useState<MoodLevel | null>(null);
  const [note, setNote] = React.useState("");
  const [isNoteSaved, setIsNoteSaved] = React.useState(false);
  /** The note sounded like a crisis: then this is no page to celebrate on. */
  const [isNoteAlarming, setIsNoteAlarming] = React.useState(false);
  const isSavingNote = React.useRef(false);
  /** The check-in made here, to be corrected by another tap. */
  const checkIn = React.useRef<Promise<string | null>>(Promise.resolve(null));
  const { dialog } = useUnsavedGuard(navigation, note.trim().length > 0 && !isNoteSaved);

  const practised = useStoredData<SummaryRow[]>(async ({ mindful, thoughts }) => {
    if (!facts) return [];
    const [sessions, records] = await Promise.all([mindful.list(), thoughts.list()]);
    return [
      ...sessions
        .filter(({ completedAt }) => completedAt >= facts.startedAt)
        .map(({ durationMs, id, type }) => ({
          ...PRACTICES[type],
          detail: minutesLabel(durationMs),
          id,
        })),
      ...records
        .filter(({ createdAt }) => createdAt >= facts.startedAt)
        .map(({ id }) => ({
          hue: "peach" as const,
          iconName: "brain",
          id,
          label: "Thought record",
        })),
    ];
  });

  // After a reload nothing is known any more. The conversation is still there.
  React.useEffect(() => {
    if (facts) return;
    if (conversationId) navigation.replace("ActiveChat", { conversationId });
    else navigation.navigate("ChatsList", undefined, { pop: true });
  }, [conversationId, facts, navigation]);

  if (!facts || !practised) return <ScreenSkeleton testID="session-summary-skeleton" />;

  const chooseMood = (level: MoodLevel): void => {
    const before = mood;
    setMood(level);
    checkIn.current = checkIn.current.then(async (id) => {
      try {
        const entry = id
          ? await moods.update(id, { level })
          : await moods.create({ level });
        confirmSaved();
        return entry.id;
      } catch (error) {
        setMood(before);
        reportWriteFailure({
          operation: "mood.create",
          error,
          message: "We couldn't save that check-in. Tap again to retry.",
        });
        return id;
      }
    });
  };

  /** @returns whether help opened just now, over this page */
  const lookAtNote = (): boolean => {
    if (!check(note)) return false;
    setIsNoteAlarming(true);
    return true;
  };

  const saveNote = async (): Promise<void> => {
    if (isSavingNote.current || !note.trim()) return;
    isSavingNote.current = true;
    lookAtNote();
    try {
      await journal.create({ body: note.trim(), title: "After a conversation" });
      confirmSaved();
      setIsNoteSaved(true);
    } catch (error) {
      reportWriteFailure({
        operation: "journal.create",
        error,
        message: "We couldn't save this note. It's still here — try again.",
      });
    } finally {
      isSavingNote.current = false;
    }
  };

  const root = navigation.getParent<NavigationProp<RootStackParamList>>();
  return (
    <>
      <SessionSummaryScreen
        firstName={profile?.name?.split(" ")[0]}
        when={`${formatDay(facts.startedAt)} · ${minutesLabel(facts.endedAt - facts.startedAt)}`}
        hadCrisis={facts.hadCrisis || isNoteAlarming || wasHelpOpened(facts.startedAt)}
        practised={practised}
        nextSteps={[
          {
            hue: "sage",
            iconName: "wind",
            id: "breathe",
            label: "A few slow breaths",
            onPress: () =>
              root?.navigate("MindfulModal", { params: {}, screen: "BreathingExerciseActive" }),
          },
          {
            hue: "peach",
            iconName: "brain",
            id: "thought",
            label: "Look at one thought, step by step",
            onPress: () => navigation.navigate("CbtThoughtRecord", {}),
          },
          {
            hue: "aurora",
            iconName: "bell",
            id: "reminder",
            label: "Set a reminder to check in",
            onPress: () => root?.navigate("NotificationsModal", { screen: "Reminders" }),
          },
        ]}
        mood={mood}
        onMoodChange={chooseMood}
        note={note}
        onNoteChange={setNote}
        onSaveNote={() => void saveNote()}
        isNoteSaved={isNoteSaved}
        onCrisisSupport={openSupport}
        // Not saved is no reason to go without help: it stays here the first time.
        onBack={() => {
          if (isNoteSaved || !lookAtNote()) navigation.goBack();
        }}
        onDone={() => {
          if (isNoteSaved || !lookAtNote()) navigation.navigate("ChatsList", undefined, { pop: true });
        }}
      />
      {dialog}
      {failureToast}
    </>
  );
}
