/** CBT thought records: the list of saved ones, and writing or changing one. */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import {
  CbtThoughtRecordScreen,
  type CbtStepIndex,
} from "../../../features/chat/screens/CbtThoughtRecordScreen";
import { Button } from "../../../shared/components/atoms/buttons/Button";
import { AppIcon } from "../../../shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "../../../shared/components/atoms/layout";
import { BracketLabel, GlassCard } from "../../../shared/components/primitives";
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
  const muted = { color: palette.warm[400], fontFamily: typography.fontFamily.sans };

  return (
    <ScreenContainer testID="thought-records-screen">
      <ScrollView contentContainerStyle={styles.scroll}>
        <TouchableOpacity
          testID="back-button"
          onPress={() => navigation.navigate("ChatsList", undefined, { pop: true })}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={[styles.back, { backgroundColor: palette.midnight[800] }]}
        >
          <AppIcon name="arrow-left" size={18} color={palette.warm[100]} />
        </TouchableOpacity>
        <BracketLabel variant="aurora">Ideas from CBT</BracketLabel>
        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            { color: palette.warm[50], fontFamily: typography.fontFamily.displayRegular },
          ]}
        >
          Thought records
        </Text>
        <Text style={muted}>
          Take one hard moment and look at it step by step. Kept on this device.
        </Text>
        <Button
          testID="new-record-button"
          label="New record"
          fullWidth
          onPress={() => navigation.navigate("CbtThoughtRecord", {})}
          style={styles.newRecord}
        />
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
            <GlassCard radius={20} style={styles.card}>
              <BracketLabel variant="muted">
                {formatDay(record.createdAt)}
              </BracketLabel>
              <Text
                numberOfLines={2}
                style={{ color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium }}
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
  const { dialog, leave } = useUnsavedGuard(
    navigation,
    !isSameRecord(draft, record ?? EMPTY),
    () => check(draft[FIELD_BY_STEP[step]]),
  );

  const finish = (): void => leave(() => navigation.navigate("ThoughtRecords", undefined, { pop: true }));
  const save = async (): Promise<void> => {
    if (isSaving.current) return;
    isSaving.current = true;
    try {
      await thoughts.save(draft, recordId);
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
      {failureToast}
    </>
  );
}

const styles = StyleSheet.create({
  back: {
    alignItems: "center",
    borderRadius: 999,
    height: 44,
    justifyContent: "center",
    marginBottom: 20,
    width: 44,
  },
  card: { marginBottom: 12, padding: 16 },
  newRecord: { marginVertical: 20 },
  scroll: { padding: 24 },
  title: { fontSize: 30, lineHeight: 36, marginVertical: 4 },
});
