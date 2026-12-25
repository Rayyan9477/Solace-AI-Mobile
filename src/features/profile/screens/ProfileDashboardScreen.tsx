/** Who this is, what they have done, and the ways on. */

import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "@/app/AuthContext";
import { APP_VERSION } from "@/shared/platform/version";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import { SettingsRow } from "@/shared/components/molecules/lists/SettingsRow";
import { SettingsSection } from "@/shared/components/molecules/lists/SettingsSection";
import { GlassCard, IconTile } from "@/shared/components/primitives";
import { PageHeader } from "@/shared/layout/PageHeader";
import { Columns } from "./Columns";
import { useTheme } from "@/shared/theme/useTheme";
import { shape } from "@/shared/theme/shape";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ProfileDashboardScreenProps {
  userName?: string;
  streakDays?: number;
  sessionCount?: number;
  mindfulHours?: number;
  unreadNotifications?: number;
  language?: string;
  onPersonalInfo?: () => void;
  onNotifications?: () => void;
  onPrivacy?: () => void;
  onLanguage?: () => void;
  onWriteToUs?: () => void;
  onLicenses?: () => void;
  onInvite?: () => void;
  onSettings?: () => void;
  onThoughtRecords?: () => void;
  onCrisisSupport?: () => void;
  onSignOut?: () => void;
  testID?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ProfileDashboardScreen({
  // Truthfulness contract (Phase 1): every field below used to carry an
  // invented default — "Rayyan Ahmed", premium, a 23-day streak, 142 sessions,
  // 3 unread. Nothing in the app captures a name and there is no subscription
  // system, so absence is the honest state, not a stand-in identity.
  userName,
  streakDays = 0,
  sessionCount = 0,
  mindfulHours = 0,
  unreadNotifications = 0,
  language = "English",
  onPersonalInfo,
  onNotifications,
  onPrivacy,
  onLanguage,
  onWriteToUs,
  onLicenses,
  onInvite,
  onSettings,
  onThoughtRecords,
  onCrisisSupport,
  onSignOut,
  testID = "profile-dashboard-screen",
}: ProfileDashboardScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { signOut } = useAuth();

  const handleSignOut = (): void => {
    if (onSignOut) {
      onSignOut();
      return;
    }
    signOut();
  };

  const time = timeFigure(mindfulHours);

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[950]} wide>
      <PageHeader title={userName ?? "Your profile"} />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Columns
          left={
            <GlassCard testID="stats-grid" style={styles.figures}>
              <Figure
                testID="stat-streak"
                iconName="flame"
                value={String(streakDays)}
                words={streakDays === 1 ? "day in a row with a check-in" : "days in a row with a check-in"}
              />
              <Figure
                testID="stat-sessions"
                iconName="book-open"
                value={String(sessionCount)}
                words={sessionCount === 1 ? "journal entry" : "journal entries"}
              />
              <Figure
                testID="stat-mindful"
                iconName="wind"
                value={`${time.value} ${time.unit}`}
                words="of practice in the last 30 days"
              />
            </GlassCard>
          }
          right={
            <>
        {/* ---------------------------------------------------------------- */}
        {/* Account section                                                    */}
        {/* ---------------------------------------------------------------- */}
        <SettingsSection title="Account" testID="account-section">
          {onSettings ? (
          <SettingsRow
            testID="row-settings"
            iconName="settings-2"
            iconHue="sage"
            label="Settings"
            onPress={onSettings}
          />
          ) : null}
          {onThoughtRecords ? (
          <SettingsRow
            testID="row-thought-records"
            iconName="brain"
            iconHue="sage"
            label="Thought records"
            onPress={onThoughtRecords}
          />
          ) : null}
          {onPersonalInfo ? (
          <SettingsRow
            testID="row-personal-info"
            iconName="user"
            iconHue="sage"
            label="Personal information"
            onPress={onPersonalInfo}
          />
          ) : null}
          {onNotifications ? (
          <SettingsRow
            testID="row-notifications"
            iconName="bell"
            iconHue="sage"
            label="Notifications"
            badgeCount={unreadNotifications}
            onPress={onNotifications}
          />
          ) : null}
          {onPrivacy ? (
          <SettingsRow
            testID="row-privacy"
            iconName="shield"
            iconHue="sage"
            label="Privacy & security"
            onPress={onPrivacy}
          />
          ) : null}
          {onLanguage ? (
          <SettingsRow
            testID="row-language"
            iconName="globe"
            iconHue="sage"
            label="Language"
            value={language}
            onPress={onLanguage}
          />
          ) : null}
        </SettingsSection>

        {/* ---------------------------------------------------------------- */}
        {/* Support section                                                    */}
        {/* ---------------------------------------------------------------- */}
                <SettingsSection title="Support" testID="support-section">
          {onCrisisSupport ? (
          <SettingsRow
            testID="row-crisis"
            iconName="phone"
            iconHue="peach"
            label="Get help now"
            onPress={onCrisisSupport}
          />
          ) : null}
          {onWriteToUs ? (
          <SettingsRow
            testID="row-write-to-us"
            iconName="message-square"
            iconHue="aurora"
            label="Questions and feedback"
            onPress={onWriteToUs}
          />
          ) : null}
          {onLicenses ? (
          <SettingsRow
            testID="row-licenses"
            iconName="file-text"
            iconHue="aurora"
            label="Licenses"
            onPress={onLicenses}
          />
          ) : null}
          {onInvite ? (
          <SettingsRow
            testID="row-invite"
            iconName="gift"
            iconHue="aurora"
            label="Invite friends"
            onPress={onInvite}
          />
          ) : null}
        </SettingsSection>

            </>
          }
        />

        {/* Alone at the end. */}
        <TouchableOpacity
          testID="sign-out-button"
          onPress={handleSignOut}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          style={[styles.signOut, { borderColor: `${palette.peach[300]}80` }]}
        >
          <AppIcon name="log-out" size={20} color={palette.peach[300]} />
          <Text style={[styles.signOutLabel, { color: palette.peach[300], fontFamily: typography.fontFamily.sansSemibold }]}>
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

/** Under an hour in minutes: "0.0 h" reads as if a practice had not counted. */
function timeFigure(hours: number): { value: string; unit: string } {
  if (hours < 1) {
    const minutes = hours > 0 ? Math.max(1, Math.round(hours * 60)) : 0;
    return { unit: "min", value: String(minutes) };
  }
  return { unit: "h", value: hours.toFixed(hours < 10 ? 1 : 0) };
}

/** A figure said in words: "12 days in a row with a check-in". */
function Figure({
  testID,
  iconName,
  value,
  words,
}: {
  testID: string;
  iconName: string;
  value: string;
  words: string;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View testID={testID} style={styles.figure} accessible accessibilityRole="text" accessibilityLabel={`${value} ${words}`}>
      <IconTile iconName={iconName} size={40} />
      <Text style={[styles.words, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
        <Text style={[styles.value, { color: palette.warm[50], fontFamily: typography.fontFamily.display }]}>
          {value}
        </Text>
        {` ${words}`}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles (alphabetically sorted)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  figure: { alignItems: "center", flexDirection: "row", gap: 14, minHeight: 56 },
  figures: { paddingHorizontal: 16, paddingVertical: 12 },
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
  value: { fontSize: 22 },
  words: { flex: 1, fontSize: 16, lineHeight: 28 },
});

export default ProfileDashboardScreen;
