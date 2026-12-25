/**
 * Profile Stack Navigator
 * @description Navigation stack for profile and settings screens.
 *
 * Sprint 4 (prototype v4.2): slimmed to ProfileDashboard + AccountSettings
 * + ProfileNotificationSettings. The 11 deep-settings screens
 * (PersonalInformation, SecuritySettings, LinkedDevices, Languages,
 * HelpCenter, etc.) were deleted; S9 builds the prototype-aligned account
 * settings surface with inline rows instead of sub-pages.
 *
 * Sprint 11: dashboard wired to repository aggregates
 * (`mood.list().length`, `journal.list().length`). Notification settings
 * read/write via the SettingsRepository key-value store.
 *
 * Phase 1.6: a rejected notification-toggle write now rolls the switch back
 * and tells the user. It previously logged to `console.warn` under `__DEV__`
 * only and left the switch in its new position, so a release build showed
 * "sound off" while the database still said on — until the next launch
 * flipped it back with no explanation.
 */

import React from "react";
import { Platform } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { NavigationProp } from "@react-navigation/native";
import type {
  ProfileStackParamList,
  RootStackParamList,
} from "../../../shared/types/navigation";

import { LicensesScreen } from "../../../features/profile/screens/LicensesScreen";
import { ProfileDashboardScreen } from "../../../features/profile/screens/ProfileDashboardScreen";
import { AccountSettingsScreen } from "../../../features/profile/screens/AccountSettingsScreen";
import { ScreenSkeleton } from "../ScreenSkeleton";
import { useWriteToUs } from "../WriteToUs";
import { useSignOut } from "./SignOut";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { useAuth } from "../../AuthContext";
import { useLock } from "../../LockProvider";
import { GlassInput } from "../../../shared/components/molecules/forms/GlassInput";
import { Modal } from "../../../shared/components/molecules/overlays/Modal";
import { PROFILE_KEYS, useAccountProfile } from "../useAccountProfile";
import { useStoredData } from "../useStoredData";
import { ThemePickerScreen } from "../../../features/onboarding/screens/ThemePickerScreen";
import { useTheme } from "../../../shared/theme/useTheme";
import {
  AgreementsRoute,
  AppLockRoute,
  ChangePasswordRoute,
  DeleteAccountDialog,
  GoalsRoute,
} from "./AccountRoutes";
import { useDataSettings } from "./DataSettings";
import { useRepositories } from "../../providers/RepositoryProvider";

/** Browsers clear what sites save when room runs out, or after weeks away. */
const BROWSER_DATA_NOTE =
  "Your diary is saved in this browser and nowhere else. Some browsers clear it when a site is not opened for a while. Installing Solace helps, and so does exporting a copy now and then.";

const Stack = createNativeStackNavigator<ProfileStackParamList>();

interface ProfileAggregates {
  readonly streakDays: number;
  readonly sessionCount: number;
  readonly mindfulHours: number;
}

/** Window used when summing mindful-session duration for the dashboard. */
const MINDFUL_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const MS_PER_HOUR = 3_600_000;

function ProfileDashboardRoute({
  navigation,
}: NativeStackScreenProps<
  ProfileStackParamList,
  "ProfileDashboard"
>): React.ReactElement {
  const profile = useAccountProfile();
  const writeToUs = useWriteToUs();
  const signOut = useSignOut();
  const root = navigation.getParent<NavigationProp<RootStackParamList>>();
  const data = useStoredData<ProfileAggregates>(
    async ({ mood, journal, mindful }) => {
      const since = Date.now() - MINDFUL_WINDOW_MS;
      const [sessionCount, streakDays, mindfulMs] = await Promise.all([
        journal.count(),
        mood.getStreak(),
        mindful.totalDurationMs({ since }),
      ]);
      return {
        streakDays,
        sessionCount,
        mindfulHours: mindfulMs / MS_PER_HOUR,
      };
    },
  );

  if (!data || !profile) {
    return (
      <ScreenSkeleton testID="profile-dashboard-skeleton" />
    );
  }

  return (
    <>
    <ProfileDashboardScreen
      userName={profile.name}
      streakDays={data.streakDays}
      sessionCount={data.sessionCount}
      mindfulHours={data.mindfulHours}
      onSettings={() => navigation.navigate("AccountSettings")}
      onThoughtRecords={() =>
        root?.navigate("MainFlow", { params: { initial: false, screen: "ThoughtRecords" }, screen: "ChatTab" }, { pop: true })
      }
      onCrisisSupport={() => root?.navigate("CrisisModal", { screen: "CrisisSupport" })}
      onWriteToUs={writeToUs.ask ?? undefined}
      onLicenses={() => navigation.navigate("Licenses")}
      onSignOut={signOut.ask}
    />
    {writeToUs.dialog}
    {signOut.dialog}
    </>
  );
}

function AccountSettingsRoute({ navigation }: any): React.ReactElement {
  const signOut = useSignOut();
  const profile = useAccountProfile();
  const { preset } = useTheme();
  const lock = useLock();
  const { exportData, askToErase, dialogs } = useDataSettings();
  const { user } = useAuth();
  const [newName, setNewName] = React.useState<string>();
  const [editing, setEditing] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);

  if (!profile) return <ScreenSkeleton testID="account-settings-skeleton" />;

  return (
    <>
      <AccountSettingsScreen
        userName={newName ?? profile.name}
        dataNote={Platform.OS === "web" ? BROWSER_DATA_NOTE : undefined}
        userEmail={profile.email}
        themeLabel={preset.label}
        onBack={() => navigation.goBack()}
        onPersonalInfo={() => setEditing(true)}
        onChangePassword={user ? () => navigation.navigate("ChangePassword") : undefined}
        onGoals={() => navigation.navigate("Goals")}
        isLockOn={lock.isOn}
        onAppLock={() => navigation.navigate("AppLock")}
        onAgreements={() => navigation.navigate("Agreements")}
        onReminders={() =>
          navigation.getParent()?.navigate("NotificationsModal", {
            initial: false,
            screen: "Reminders",
          })
        }
        onAppearance={() => navigation.navigate("Appearance")}
        onEmergencyContact={() =>
          navigation
            .getParent()
            ?.navigate("CrisisModal", { screen: "EmergencyContact" })
        }
        onExportData={exportData}
        onDeleteData={askToErase}
        onDeleteAccount={user ? () => setDeleting(true) : undefined}
        onSignOut={signOut.ask}
      />
      <NameDialog
        visible={editing}
        name={newName ?? profile.name ?? ""}
        onClose={() => setEditing(false)}
        onSaved={setNewName}
      />
      <DeleteAccountDialog visible={deleting} onClose={() => setDeleting(false)} />
      {dialogs}
      {signOut.dialog}
    </>
  );
}

function NameDialog({
  visible,
  name,
  onClose,
  onSaved,
}: {
  visible: boolean;
  name: string;
  onClose: () => void;
  onSaved: (name: string) => void;
}): React.ReactElement {
  const { settings } = useRepositories();
  const { user, updateDisplayName } = useAuth();
  const [errorMessage, setErrorMessage] = React.useState<string>();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const [draft, setDraft] = React.useState(name);
  React.useEffect(() => {
    if (visible) setDraft(name);
  }, [name, visible]);

  const save = async (): Promise<void> => {
    if (draft.trim().length === 0) return;
    setErrorMessage(undefined);
    if (user) {
      const result = await updateDisplayName(draft.trim());
      if (result.ok) onClose();
      else setErrorMessage(result.message);
      return;
    }
    try {
      await settings.set({ key: PROFILE_KEYS.name, value: draft.trim() });
      onSaved(draft.trim());
      onClose();
    } catch (error) {
      reportWriteFailure({
        operation: "settings.set",
        error,
        message: "We couldn't save your name. Please try again.",
      });
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        title="What should we call you?"
        showCloseButton
        onDismiss={onClose}
        actions={[
          {
            disabled: draft.trim().length === 0,
            label: "Save",
            onPress: () => void save(),
          },
        ]}
      >
        <GlassInput
          testID="name"
          label="Your name"
          value={draft}
          onChangeText={setDraft}
          iconName="user"
          autoComplete="name"
          maxLength={60}
          errorText={errorMessage}
          accessibilityLabel="Your name"
          onSubmitEditing={() => void save()}
        />
      </Modal>
      {failureToast}
    </>
  );
}

function LicensesRoute({ navigation }: any): React.ReactElement {
  return (
    <LicensesScreen
      onBack={() => navigation.navigate("ProfileDashboard")}
      onCrisisSupport={() => navigation.getParent()?.navigate("CrisisModal", { screen: "CrisisSupport" })}
    />
  );
}

/** Applies at once and is remembered by the theme provider itself. */
function AppearanceRoute({ navigation }: any): React.ReactElement {
  const { id, setTheme } = useTheme();
  return (
    <ThemePickerScreen
      selectedThemeId={id}
      onThemeChange={(next) => void setTheme(next)}
      onBack={() => navigation.goBack()}
      onContinue={() => navigation.goBack()}
      ctaLabel="Done"
      title="Appearance"
    />
  );
}

export function ProfileStack(): React.ReactElement {
  return (
    <Stack.Navigator
      initialRouteName="ProfileDashboard"
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="ProfileDashboard" component={ProfileDashboardRoute} />
      <Stack.Screen name="AccountSettings" component={AccountSettingsRoute} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordRoute} />
      <Stack.Screen name="Agreements" component={AgreementsRoute} />
      <Stack.Screen name="AppLock" component={AppLockRoute} />
      <Stack.Screen name="Goals" component={GoalsRoute} />
      <Stack.Screen name="Licenses" component={LicensesRoute} />
      <Stack.Screen name="Appearance" component={AppearanceRoute} />
    </Stack.Navigator>
  );
}
