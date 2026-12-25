/** Settings pages about the account: password, agreements, goals, deletion. */
import React from "react";
import { StyleSheet, Text } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { NavigationProp } from "@react-navigation/native";

import { AuthForm } from "../../../features/auth/components/AuthForm";
import { LegalText } from "../../../features/auth/screens/ConsentScreen";
import { AppLockScreen } from "../../../features/auth/screens/AppLockScreen";
import { NewPasswordScreen } from "../../../features/auth/screens/NewPasswordScreen";
import {
  GoalsPickerScreen,
  type GoalId,
} from "../../../features/onboarding/screens/GoalsPickerScreen";
import { useTheme } from "../../../shared/theme/useTheme";
import { Button } from "../../../shared/components/atoms/buttons/Button";
import { SettingsRow } from "../../../shared/components/molecules/lists/SettingsRow";
import { GlassCard } from "../../../shared/components/primitives";
import { GlassInput } from "../../../shared/components/molecules/forms/GlassInput";
import { Modal } from "../../../shared/components/molecules/overlays/Modal";
import { ScreenSkeleton } from "../ScreenSkeleton";
import { GOALS_KEY, parseGoals } from "../../../shared/content/goals";
import { LEGAL_DOCUMENTS, type LegalDocument } from "../../../shared/content/legal";
import type {
  ProfileStackParamList,
  RootStackParamList,
} from "../../../shared/types/navigation";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { hasBiometrics } from "../../../shared/lock/biometrics";
import { useAuth } from "../../AuthContext";
import { useLock } from "../../LockProvider";
import { useRepositories } from "../../providers/RepositoryProvider";
import { useStoredData } from "../useStoredData";

type Props<Route extends keyof ProfileStackParamList> = NativeStackScreenProps<
  ProfileStackParamList,
  Route
>;

const openCrisisSupport = (
  navigation: Pick<NavigationProp<ProfileStackParamList>, "getParent">,
): void =>
  navigation
    .getParent<NavigationProp<RootStackParamList>>()
    ?.navigate("CrisisModal", { screen: "CrisisSupport" });

export function ChangePasswordRoute({
  navigation,
}: Props<"ChangePassword">): React.ReactElement {
  const { changePassword } = useAuth();
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string>();
  const [isDone, setIsDone] = React.useState(false);
  const close = (): void => navigation.navigate("AccountSettings", undefined, { pop: true });

  if (isDone) {
    return (
      <AuthForm
        testID="password-changed-screen"
        headline="Your password is changed"
        subtitle="You're still signed in here, and signed out everywhere else."
        onCrisisSupport={() => openCrisisSupport(navigation)}
      >
        <Button testID="done-button" label="Done" fullWidth onPress={close} />
      </AuthForm>
    );
  }
  return (
    <NewPasswordScreen
      askForCurrent
      loading={submitting}
      errorMessage={errorMessage}
      onBack={close}
      onCrisisSupport={() => openCrisisSupport(navigation)}
      onSubmit={async (next, current) => {
        setSubmitting(true);
        setErrorMessage(undefined);
        const result = await changePassword(current, next);
        setSubmitting(false);
        if (result.ok) setIsDone(true);
        else setErrorMessage(result.message);
      }}
    />
  );
}

export function AgreementsRoute({ navigation }: Props<"Agreements">): React.ReactElement {
  const [reading, setReading] = React.useState<LegalDocument | null>(null);
  return (
    <AuthForm
      testID="agreements-screen"
      headline="What you agreed to"
      onBack={() => navigation.navigate("AccountSettings", undefined, { pop: true })}
      onCrisisSupport={() => openCrisisSupport(navigation)}
    >
      <GlassCard style={styles.rows}>
        {LEGAL_DOCUMENTS.map((document) => (
          <SettingsRow
            key={document.id}
            testID={`read-${document.id}`}
            iconName="file-text"
            label={document.title}
            onPress={() => setReading(document)}
          />
        ))}
      </GlassCard>
      <Modal
        visible={reading !== null}
        title={reading?.title}
        showCloseButton
        onDismiss={() => setReading(null)}
      >
        {reading ? <LegalText document={reading} /> : null}
      </Modal>
    </AuthForm>
  );
}

export function GoalsRoute({ navigation }: Props<"Goals">): React.ReactElement {
  const { settings } = useRepositories();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const stored = useStoredData(async (repositories) =>
    parseGoals(await repositories.settings.getValue(GOALS_KEY)),
  );
  const [changed, setChanged] = React.useState<GoalId[] | null>(null);
  if (!stored) return <ScreenSkeleton testID="goals-skeleton" />;
  const goals = changed ?? stored;

  const save = async (): Promise<void> => {
    try {
      await settings.set({ key: GOALS_KEY, value: JSON.stringify(goals) });
      navigation.goBack();
    } catch (error) {
      reportWriteFailure({
        operation: "settings.set",
        error,
        message: "We couldn't save your goals. Please try again.",
      });
    }
  };
  return (
    <>
      <GoalsPickerScreen
        selectedGoals={goals}
        onGoalsChange={setChanged}
        onBack={() => navigation.goBack()}
        onContinue={() => void save()}
        ctaLabel="Save"
        title="Your goals"
      />
      {failureToast}
    </>
  );
}

export function AppLockRoute({ navigation }: Props<"AppLock">): React.ReactElement {
  const { mode } = useAuth();
  const lock = useLock();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const [canUseBiometrics, setCanUseBiometrics] = React.useState(false);
  React.useEffect(() => {
    hasBiometrics().then(setCanUseBiometrics, (error: unknown) =>
      logSilentFailure("lock.hasBiometrics", error),
    );
  }, []);
  return (
    <>
      <AppLockScreen
        isOn={lock.isOn}
        onTurnOn={lock.turnOn}
        onTurnOff={lock.turnOff}
        onLockNow={lock.lockNow}
        biometrics={
          canUseBiometrics
            ? {
                isOn: lock.useBiometrics,
                onChange: (use) =>
                  void lock.setUseBiometrics(use).catch((error: unknown) =>
                    reportWriteFailure({
                      operation: "settings.set",
                      error,
                      message: "We couldn't save that. Please try again.",
                    }),
                  ),
              }
            : undefined
        }
        forgottenNote={
          mode === "remote"
            ? "If you forget the PIN, sign in again with your password."
            : "If you forget the PIN in this demo, the only way back in is to erase everything."
        }
        onBack={() => navigation.navigate("AccountSettings", undefined, { pop: true })}
        onCrisisSupport={() => openCrisisSupport(navigation)}
      />
      {failureToast}
    </>
  );
}

export function DeleteAccountDialog({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}): React.ReactElement {
  const { deleteAccount } = useAuth();
  const { palette, typography } = useTheme();
  const { eraseData } = useRepositories();
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string>();
  React.useEffect(() => {
    if (visible) return;
    setPassword("");
    setErrorMessage(undefined);
  }, [visible]);

  const submit = async (): Promise<void> => {
    if (submitting || !password) return;
    setSubmitting(true);
    setErrorMessage(undefined);
    // `eraseData` belongs to this account's database, so it is taken now:
    // a deleted account is signed out, and its database closed.
    const result = await deleteAccount(password, async () => {
      try {
        await eraseData();
        return true;
      } catch (error) {
        logSilentFailure("eraseData.afterDelete", error);
        return false;
      }
    });
    setSubmitting(false);
    if (!result.ok) setErrorMessage(result.message);
  };

  return (
    <Modal
      visible={visible}
      isAlert
      title="Delete your account?"
      onDismiss={submitting ? () => undefined : onClose}
      actions={[
        {
          disabled: submitting || !password,
          label: submitting ? "Deleting…" : "Delete account",
          onPress: () => void submit(),
          variant: "danger",
        },
        { disabled: submitting, label: "Keep it", onPress: onClose, variant: "primary" },
      ]}
    >
      <Text style={[styles.warning, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
        Your account is closed, your name and email address are removed, and
        everything saved on this device is deleted. This cannot be undone.
        Conversations already on our servers are not erased by this yet. To
        have them removed, contact the person who invited you to the pilot.
      </Text>
      <GlassInput
        testID="delete-password"
        label="Your password"
        value={password}
        onChangeText={setPassword}
        iconName="lock"
        secureTextEntry
        autoComplete="current-password"
        errorText={errorMessage}
        accessibilityLabel="Your password, to confirm"
        onSubmitEditing={() => void submit()}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  rows: { paddingVertical: 4 },
  warning: { fontSize: 16, lineHeight: 24, marginBottom: 16 },
});
