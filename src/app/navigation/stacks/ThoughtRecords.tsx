/** CBT thought records: the list of saved ones, and writing or changing one. */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import {
  CbtThoughtRecordScreen,
  type CbtStepIndex,
} from "../../../features/chat/screens/CbtThoughtRecordScreen";
import { MAIN_ACTION_SPACE, MainAction } from "../../../shared/components/atoms/buttons/MainAction";
import { ScreenContainer } from "../../../shared/components/atoms/layout";
import { GlassCard } from "../../../shared/components/primitives";
import { PageHeader } from "../../../shared/layout/PageHeader";
import { ScreenSkeleton } from "../ScreenSkeleton";
import type { ThoughtRecordContent } from "../../../shared/data/repositories/ThoughtRecordRepository";
import { useTheme } from "../../../shared/theme/useTheme";
import type { ChatStackParamList } from "../../../shared/types/navigation";
import { confirmSaved } from "../../../shared/platform/confirmSaved";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { useRepositories } from "../../providers/RepositoryProvider";
import { formatDay } from "../../../shared/utils/dates";
import { MissingPage } from "../MissingPage";
import { ConfirmDelete } from "../ConfirmDelete";
import { useCrisisCheck } from "../useCrisisCheck";
import { useKeptDraft } from "../useKeptDraft";
import { useStoredData } from "../useStoredData";
import { useUnsavedGuard } from "../useUnsavedGuard";

type Props<Route extends keyof ChatStackParamList> = NativeStackScreenProps<
  ChatStackParamList,
  Route
>;

const LAST_STEP = 5;
const EMPTY: ThoughtRecordContent = {
  action: "",
  distortions: [],
  emotion: "",
  reframe: "",
  situation: "",
  thought: "",
};
/** What each step asks for. */
const FIELD_BY_STEP = {
  1: "situation",
  2: "thought",
  3: "emotion",
  4: "reframe",
  5: "action",
} as const;

export function ThoughtRecordsRoute({
  navigation,
}: Props<"ThoughtRecords">): React.ReactElement {
  const { palette, typography } = useTheme();
  const records = useStoredData(({ thoughts }) => thoughts.list());
  if (!records) return <ScreenSkeleton testID="thought-records-skeleton" />;
  const muted = [styles.text, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }];

  return (
    <ScreenContainer testID="thought-records-screen">
      <PageHeader
        title="Thought records"
        subtitle="Look at one hard moment, step by step. Kept on this device."
        onBack={() => navigation.navigate("ChatsList", undefined, { pop: true })}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        {records.length === 0 ? (
          <Text testID="no-records" style={muted}>
            Nothing here yet. A record takes about five minutes.
          </Text>
        ) : null}
        {records.map((record) => (
          <TouchableOpacity
            key={record.id}
            testID={`thought-record-${record.id}`}
            onPress={() => navigation.navigate("CbtThoughtRecord", { recordId: record.id })}
            accessibilityRole="button"
          >
            <GlassCard style={styles.card}>
              <Text style={[styles.date, { color: palette.warm[400], fontFamily: typography.fontFamily.sans }]}>
                {formatDay(record.createdAt)}
              </Text>
              <Text
                numberOfLines={2}
                style={[styles.text, { color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium }]}
              >
                {record.situation}
              </Text>
              <Text numberOfLines={2} style={muted}>
                {record.reframe}
              </Text>
            </GlassCard>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <MainAction
        testID="new-record-button"
        icon="plus"
        label="New record"
        onPress={() => navigation.navigate("CbtThoughtRecord", {})}
      />
    </ScreenContainer>
  );
}

const isSameRecord = (a: ThoughtRecordContent, b: ThoughtRecordContent): boolean =>
  Object.values(FIELD_BY_STEP).every((field) => a[field].trim() === b[field].trim()) &&
  [...a.distortions].sort().join() === [...b.distortions].sort().join();

export function ThoughtRecordRoute({
  navigation,
  route,
}: Props<"CbtThoughtRecord">): React.ReactElement {
  const recordId = route.params?.recordId;
  const { thoughts } = useRepositories();
  const { palette } = useTheme();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const [step, setStep] = React.useState<CbtStepIndex>(1);
  const [draft, setDraft] = React.useState<ThoughtRecordContent>(EMPTY);
  const [deleting, setDeleting] = React.useState(false);

  const loaded = useStoredData(
    async (stored) => ({ record: recordId ? await stored.thoughts.byId(recordId) : null }),
    recordId,
  );
  const record = loaded?.record;
  // Once: it is read again on every return to this page, and what was typed
  // since must not be replaced by what was saved before.
  const filledFrom = React.useRef<string>(undefined);
  React.useEffect(() => {
    if (!record || filledFrom.current === record.id) return;
    filledFrom.current = record.id;
    setDraft(record);
  }, [record]);
  const isSaving = React.useRef(false);
  const { check } = useCrisisCheck(navigation);
  const isDirty = !isSameRecord(draft, record ?? EMPTY);
  const { forget, notice } = useKeptDraft({
    bringBack: (kept) => {
      // With what was typed while the diary was opening, if it was.
      const typed = isDirty ? draft : EMPTY;
      const text = (field: (typeof FIELD_BY_STEP)[keyof typeof FIELD_BY_STEP]): string =>
        [String(kept[field] ?? ""), typed[field]].filter(Boolean).join("\n");
      const chosen = Array.isArray(kept.distortions) ? kept.distortions.map(String) : [];
      setDraft({
        action: text("action"),
        distortions: [...new Set([...chosen, ...typed.distortions])],
        emotion: text("emotion"),
        reframe: text("reframe"),
        situation: text("situation"),
        thought: text("thought"),
      });
    },
    draft,
    id: recordId,
    isDirty,
    isReady: loaded !== null && (!recordId || filledFrom.current === recordId),
    kind: "thought",
  });
  const { dialog, leave } = useUnsavedGuard(navigation, isDirty, () => {
    const holdsBack = check(draft[FIELD_BY_STEP[step]]);
    if (!holdsBack) forget();
    return holdsBack;
  });

  const finish = (): void => leave(() => navigation.navigate("ThoughtRecords", undefined, { pop: true }));
  const save = async (): Promise<void> => {
    if (isSaving.current) return;
    isSaving.current = true;
    try {
      await thoughts.save(draft, recordId);
      forget();
      confirmSaved();
      finish();
    } catch (error) {
      isSaving.current = false;
      reportWriteFailure({
        operation: "thoughts.save",
        error,
        message: "We couldn't save this record. It's still here — try again.",
      });
    }
  };
  const remove = async (): Promise<void> => {
    setDeleting(false);
    try {
      if (recordId) await thoughts.delete(recordId);
      forget();
      finish();
    } catch (error) {
      reportWriteFailure({
        operation: "thoughts.delete",
        error,
        message: "We couldn't delete this record. Please try again.",
      });
    }
  };

  if (!loaded) return <ScreenSkeleton testID="thought-record-skeleton" />;
  if (recordId && !record) {
    return (
      <MissingPage
        what="This record"
        back="All thought records"
        onBack={() => navigation.navigate("ThoughtRecords", undefined, { pop: true })}
        testID="record-missing"
      />
    );
  }

  return (
    <>
      <CbtThoughtRecordScreen
        currentStep={step}
        situation={draft.situation}
        thought={draft.thought}
        emotion={draft.emotion}
        reframe={draft.reframe}
        action={draft.action}
        selectedDistortions={[...draft.distortions]}
        canContinue={draft[FIELD_BY_STEP[step]].trim().length > 0}
        onTextChange={(field, value) =>
          setDraft((current) => ({ ...current, [field]: value }))
        }
        onToggleDistortion={(label) =>
          setDraft((current) => ({
            ...current,
            distortions: current.distortions.includes(label)
              ? current.distortions.filter((name) => name !== label)
              : [...current.distortions, label],
          }))
        }
        onBack={() =>
          step > 1 ? setStep((step - 1) as CbtStepIndex) : navigation.goBack()
        }
        onNext={() => {
          check(draft[FIELD_BY_STEP[step]]);
          if (step < LAST_STEP) setStep((step + 1) as CbtStepIndex);
          else void save();
        }}
        onDelete={record ? () => setDeleting(true) : undefined}
      />
      <ConfirmDelete
        visible={deleting}
        title="Delete this record?"
        onKeep={() => setDeleting(false)}
        onDelete={() => void remove()}
      />
      {dialog}
      {notice}
      {failureToast}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: 4, padding: 16 },
  date: { fontSize: 13, lineHeight: 18 },
  scroll: { gap: 12, paddingBottom: MAIN_ACTION_SPACE, paddingHorizontal: 20 },
  text: { fontSize: 16, lineHeight: 23 },
});
