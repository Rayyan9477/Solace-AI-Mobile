/** Settings, in groups. */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { APP_VERSION } from "@/shared/platform/version";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { SettingsRow } from "@/shared/components/molecules/lists/SettingsRow";
import { SettingsSection } from "@/shared/components/molecules/lists/SettingsSection";
import { PageHeader } from "@/shared/layout/PageHeader";
import { Columns } from "./Columns";
import { useTheme } from "@/shared/theme/useTheme";
import { shape } from "@/shared/theme/shape";

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface AccountSettingsScreenProps {
  userName?: string;
  userEmail?: string;
  subscriptionLabel?: string;
  themeLabel?: string;
  languageLabel?: string;
  checkInTime?: string;
  isLockOn?: boolean;

  onBack: () => void;
  onPersonalInfo?: () => void;
  onEmail?: () => void;
  onChangePassword?: () => void;
  onSubscription?: () => void;
  onReminders?: () => void;
  onAppearance?: () => void;
  onLanguage?: () => void;
  onCheckInTime?: () => void;
  onPrivacy?: () => void;
  onAppLock?: () => void;
  onEmergencyContact?: () => void;
  onExportData?: () => void;
  /** What to know about how safe the data is where it is. */
  dataNote?: string;
  onGoals?: () => void;
  onAgreements?: () => void;
  /** Erases what is on this device. */
  onDeleteData?: () => void;
  /** Deletes the account itself. */
  onDeleteAccount?: () => void;
  onSignOut?: () => void;

  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function AccountSettingsScreen({
  userName,
  userEmail,
  subscriptionLabel,
  themeLabel = "Dark",
  languageLabel = "English",
  checkInTime,
  isLockOn = false,

  onBack,
  onPersonalInfo,
  onEmail,
  onChangePassword,
  onSubscription,
  onReminders,
  onAppearance,
  onLanguage,
  onCheckInTime,
  onPrivacy,
  onAppLock,
  onEmergencyContact,
  onExportData,
  dataNote,
  onGoals,
  onAgreements,
  onDeleteData,
  onDeleteAccount,
  onSignOut,

  testID = "account-settings-screen",
  style,
}: AccountSettingsScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style as ViewStyle | undefined}
      wide
    >
      <PageHeader title="Settings" onBack={onBack} leaveLabel="Go back" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Columns
          left={
            <>
        <SettingsSection title="Account" testID="account-section">
          {onPersonalInfo ? (
          <SettingsRow
            testID="row-personal-info"
            iconName="user"
            iconHue="sage"
            label="Your name"
            value={userName ?? "Not added yet"}
            onPress={onPersonalInfo}
          />
          ) : null}
          {userEmail ? (
          <SettingsRow
            testID="row-email"
            iconName="mail"
            iconHue="sage"
            label="Email address"
            value={userEmail}
            onPress={onEmail}
          />
          ) : null}
          {onChangePassword ? (
          <SettingsRow
            testID="row-change-password"
            iconName="lock"
            iconHue="sage"
            label="Change password"
            onPress={onChangePassword}
          />
          ) : null}
          {onSubscription ? (
          <SettingsRow
            testID="row-subscription"
            iconName="credit-card"
            iconHue="sage"
            label="Subscription"
            value={subscriptionLabel ?? "Free"}
            onPress={onSubscription}
          />
          ) : null}
        </SettingsSection>

        <SettingsSection title="Preferences" testID="preferences-section">
          {onGoals ? (
          <SettingsRow
            testID="row-goals"
            iconName="target"
            iconHue="lavender"
            label="Goals"
            onPress={onGoals}
          />
          ) : null}
          {onReminders ? (
          <SettingsRow
            testID="row-reminders"
            iconName="bell"
            iconHue="sage"
            label="Reminders"
            onPress={onReminders}
          />
          ) : null}
          {onAppearance ? (
          <SettingsRow
            testID="row-appearance"
            iconName="moon"
            iconHue="sage"
            label="Appearance"
            value={themeLabel}
            onPress={onAppearance}
          />
          ) : null}
          {onLanguage ? (
          <SettingsRow
            testID="row-language"
            iconName="globe"
            iconHue="sage"
            label="Language"
            value={languageLabel}
            onPress={onLanguage}
          />
          ) : null}
          {onCheckInTime ? (
          <SettingsRow
            testID="row-checkin-time"
            iconName="clock"
            iconHue="sage"
            label="Daily check-in"
            value={checkInTime ?? "Not set"}
            onPress={onCheckInTime}
          />
          ) : null}
        </SettingsSection>

            </>
          }
          right={
            <>
        <SettingsSection title="Privacy & safety" testID="privacy-section">
          {onPrivacy ? (
          <SettingsRow
            testID="row-privacy"
            iconName="shield"
            iconHue="sage"
            label="Privacy & security"
            onPress={onPrivacy}
          />
          ) : null}
          {onAppLock ? (
          <SettingsRow
            testID="row-app-lock"
            iconName="lock"
            iconHue="lavender"
            label="App lock"
            value={isLockOn ? "On" : "Off"}
            onPress={onAppLock}
          />
          ) : null}
          {onEmergencyContact ? (
          <SettingsRow
            testID="row-emergency-contact"
            iconName="phone"
            iconHue="peach"
            label="Emergency contact"
            onPress={onEmergencyContact}
          />
          ) : null}
          {onExportData ? (
          <SettingsRow
            testID="row-export-data"
            iconName="download"
            iconHue="sage"
            label="Export my data"
            onPress={onExportData}
          />
          ) : null}
          {onAgreements ? (
          <SettingsRow
            testID="row-agreements"
            iconName="shield-check"
            iconHue="sage"
            label="Agreements"
            onPress={onAgreements}
          />
          ) : null}
          {onDeleteData ? (
          <SettingsRow
            testID="row-delete-data"
            iconName="trash-2"
            label="Delete my data"
            destructive
            onPress={onDeleteData}
          />
          ) : null}
          {onDeleteAccount ? (
          <SettingsRow
            testID="row-delete-account"
            iconName="trash-2"
            label="Delete my account"
            destructive
            onPress={onDeleteAccount}
          />
          ) : null}
        </SettingsSection>
        {dataNote ? (
          <Text
            testID="data-note"
            style={[
              styles.dataNote,
              { color: palette.warm[200], fontFamily: typography.fontFamily.sans },
            ]}
          >
            {dataNote}
          </Text>
        ) : null}

            </>
          }
        />

        {/* Alone at the end. */}
        <TouchableOpacity
          testID="sign-out-button"
          onPress={onSignOut}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          style={[styles.signOut, { borderColor: `${palette.peach[300]}80` }]}
        >
          <AppIcon name="log-out" size={20} color={palette.peach[300]} />
          <Text
            style={[styles.signOutLabel, { color: palette.peach[300], fontFamily: typography.fontFamily.sansSemibold }]}
          >
            Sign out
          </Text>
        </TouchableOpacity>

        <Text
          testID="version-footer"
          style={[styles.footer, { color: palette.warm[400], fontFamily: typography.fontFamily.sans }]}
          accessibilityRole="text"
        >
          {`Solace ${APP_VERSION}`}
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles (alphabetically sorted)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  dataNote: { fontSize: 14, lineHeight: 20, marginHorizontal: 4 },
  footer: { fontSize: 13, textAlign: "center" },
  scroll: { gap: 24, paddingBottom: 32, paddingHorizontal: 20 },
  signOut: {
    alignItems: "center",
    alignSelf: "center",
    borderRadius: shape.pill,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    maxWidth: 440,
    minHeight: 52,
    width: "100%",
  },
  signOutLabel: { fontSize: 16 },
});

export default AccountSettingsScreen;
