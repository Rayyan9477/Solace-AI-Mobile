/**
 * CrisisSupportScreen — prototype v4.2 #12 (Sprint 9).
 *
 * Modal-style crisis support surface. Soft warm peach palette (deliberately not
 * alarming red). Offers three direct resources (988 phone, 741741 SMS,
 * international) plus an "Or talk to Solace" AI fallback and a low-friction
 * dismiss link.
 *
 * Maps to `prototypes/screens/12-crisis.js`.
 */

import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { ScreenContainer } from "@/shared/components/atoms/layout";
import {
  BracketLabel,
  GlassCard,
  HeroCard,
  IconTile,
  SmokeBlob,
} from "@/shared/components/primitives";
import { useIsShortWindow } from "@/shared/layout/layout";
import { useTheme } from "@/shared/theme/useTheme";

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

/**
 * Hero copy, hoisted verbatim so the spoken announcement and the rendered
 * headline can never drift apart. The wording itself is unchanged from the
 * prototype and still awaits clinician sign-off (DESIGN.md §13) — do not edit.
 */
const HEADLINE_LEAD = "We’re here";
const HEADLINE_EMPHASIS = "for you.";
const SUBTITLE =
  "Talk to someone right now — completely confidential, available 24/7.";

/**
 * What a screen reader speaks when the surface opens. Assembled from the two
 * strings above — the heading leads, so a user in crisis hears what this screen
 * is before any supporting detail.
 */
const CRISIS_ANNOUNCEMENT = `${HEADLINE_LEAD} ${HEADLINE_EMPHASIS} ${SUBTITLE}`;

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/** The trusted person the user recorded on `EmergencyContactScreen`. */
export interface CrisisEmergencyContact {
  readonly name: string;
  readonly relationship: string;
  readonly phone: string;
}

/** A number to dial by hand, shown right below what was pressed. */
export interface NumberToDial {
  readonly resource: "call" | "text" | "contact" | "emergency";
  readonly number: string;
  /** What to do with it, e.g. "Text HOME to this number". */
  readonly instruction: string;
  readonly onCopy?: () => void;
  readonly isCopied?: boolean;
}

export interface CrisisSupportScreenProps {
  /**
   * Pressing "Call" can do nothing at all: a computer, a tablet without a SIM.
   * Set once something was pressed, so that there is always a way to go on.
   */
  numberToDial?: NumberToDial;
  /** The 988 Lifeline's own chat, for whoever cannot or does not want to call. */
  onChatOnline: () => void;
  /** Add or change the trusted person. Left out where it cannot be saved. */
  onEditEmergencyContact?: () => void;
  onClose: () => void;
  onCallHotline: () => void;
  onCallEmergency: () => void;
  /**
   * The user's saved emergency contact, if they recorded one. Absent means
   * they have not — render nothing rather than a prompt, so the crisis screen
   * stays focused on resources that are available right now.
   */
  emergencyContact?: CrisisEmergencyContact;
  onCallEmergencyContact?: () => void;
  onTextLine: () => void;
  onInternational: () => void;
  /** Left out where there is no conversation to go to. */
  onStartChat?: () => void;
  onDismiss: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CrisisSupportScreen({
  numberToDial,
  onChatOnline,
  onEditEmergencyContact,
  onClose,
  onCallHotline,
  onCallEmergency,
  emergencyContact,
  onCallEmergencyContact,
  onTextLine,
  onInternational,
  onStartChat,
  onDismiss,
  testID = "crisis-support-screen",
  style,
}: CrisisSupportScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  // Sideways on a phone the numbers come before the words.
  const isShort = useIsShortWindow();

  /**
   * Announce the crisis message the moment the surface opens.
   *
   * The `accessibilityLiveRegion` on the hero block covers Android only — RN
   * 0.81 ignores that prop on iOS, where VoiceOver says nothing at all when a
   * modal screen mounts. Announcing on every platform is deliberate: a
   * duplicated announcement is a far smaller harm than a user in crisis never
   * being told the surface opened. Mount-only (empty dep array) so a re-render
   * cannot interrupt the reader mid-sentence.
   */
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(CRISIS_ANNOUNCEMENT);
  }, []);

  return (
    <ScreenContainer
      testID={testID}
      backgroundColor={palette.midnight[950]}
      style={style as ViewStyle | undefined}
    >
      <LinearGradient
        colors={[
          palette.midnight[700],
          palette.midnight[800],
          palette.midnight[950],
        ]}
        locations={[0, 0.5, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
        accessibilityElementsHidden aria-hidden
        importantForAccessibility="no-hide-descendants"
      />

      <View
        pointerEvents="none"
        style={styles.blobWrap}
        accessibilityElementsHidden aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        <SmokeBlob
          testID="crisis-smoke-blob"
          tint="peach"
          size={320}
          opacity={0.32}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Top bar — close button right-aligned */}
        <View style={styles.topBar}>
          <TouchableOpacity
            testID="close-button"
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close crisis support"
            hitSlop={{ bottom: 8, left: 8, right: 8, top: 8 }}
            style={[
              styles.closeButton,
              {
                backgroundColor: palette.midnight[800],
                borderColor: palette.midnight[600],
              },
            ]}
          >
            <AppIcon name="x" size={18} color={palette.warm[100]} />
          </TouchableOpacity>
        </View>

        {/* Center stack */}
        <View style={[styles.heroBlock, isShort && styles.shortHero]}>
          {isShort ? null : <BracketLabel variant="peach">You are not alone</BracketLabel>}

          {/*
            The alert region deliberately starts BELOW the kicker: a live region
            reads its subtree in order, and the heading — not the "You are not
            alone" label — has to be the first thing a screen reader speaks.
          */}
          <View
            testID="crisis-alert-region"
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
            style={styles.alertRegion}
          >
            <Text
              testID="crisis-headline"
              accessibilityRole="header"
              style={[
                styles.headline,
                {
                  color: palette.warm[50],
                  fontFamily: typography.fontFamily.displayRegular,
                },
              ]}
            >
              {`${HEADLINE_LEAD}${isShort ? " " : "\n"}`}
              <Text
                style={[
                  styles.headlineItalic,
                  {
                    color: palette.warm[50],
                    fontFamily: typography.fontFamily.displayItalic,
                  },
                ]}
              >
                {HEADLINE_EMPHASIS}
              </Text>
            </Text>

            {isShort ? null : <Text
              testID="crisis-subtitle"
              style={[styles.subtitle, { color: palette.warm[200] }]}
            >
              {SUBTITLE}
            </Text>}
          </View>
        </View>

        {/* Resource cards */}
        <View style={[styles.resources, isShort && styles.shortResources]}>
          <TouchableOpacity
            testID="call-emergency-button"
            onPress={onCallEmergency}
            accessibilityRole="button"
            style={[styles.emergency, { borderColor: palette.peach[300] }]}
          >
            <Text
              style={[
                styles.emergencyText,
                { color: palette.warm[50], fontFamily: typography.fontFamily.sans },
              ]}
            >
              {"In danger right now? "}
              <Text
                style={{
                  color: palette.peach[300],
                  fontFamily: typography.fontFamily.sansSemibold,
                }}
              >
                Call 911
              </Text>
              {" or your local emergency number."}
            </Text>
          </TouchableOpacity>
          {numberToDial?.resource === "emergency" ? <DialCard {...numberToDial} /> : null}

          {/* 988 hotline — HeroCard with peach accent */}
          <HeroCard testID="resource-988-hero" radius={20}>
            <TouchableOpacity
              testID="call-988-button"
              onPress={onCallHotline}
              accessibilityRole="button"
              accessibilityLabel="Call 988, Suicide and Crisis Lifeline, 24/7"
              activeOpacity={0.85}
              style={[
                styles.resourceInner,
                { backgroundColor: palette.midnight[800] },
              ]}
            >
              <IconTile
                iconName="phone"
                hue="peach"
                size={48}
                iconSize={20}
                style={styles.resourceIcon}
              />
              <View style={styles.resourceBody}>
                <Text
                  style={[
                    styles.resourceTitle,
                    {
                      color: palette.warm[50],
                      fontFamily: typography.fontFamily.sansSemibold,
                    },
                  ]}
                >
                  {"Call "}
                  <Text
                    style={{ fontFamily: typography.fontFamily.monoMedium }}
                  >
                    988
                  </Text>
                </Text>
                <Text
                  style={[styles.resourceCaption, { color: palette.warm[400] }]}
                >
                  Suicide & Crisis Lifeline · 24/7
                </Text>
              </View>
              <View
                testID="call-988-fab"
                style={[
                  styles.peachFab,
                  { backgroundColor: palette.peach[300] },
                ]}
                accessibilityElementsHidden aria-hidden
                importantForAccessibility="no-hide-descendants"
              >
                <AppIcon name="phone" size={18} color={palette.midnight[950]} />
              </View>
            </TouchableOpacity>
          </HeroCard>
          {numberToDial?.resource === "call" ? <DialCard {...numberToDial} /> : null}

          {/* Text line 741741 */}
          <TouchableOpacity
            testID="text-line-button"
            onPress={onTextLine}
            accessibilityRole="button"
            accessibilityLabel="Text HOME to 741741, Crisis Text Line, free SMS"
            activeOpacity={0.85}
            style={styles.resourceTouchable}
          >
            <GlassCard radius={20} style={styles.glassResource}>
              <View style={styles.resourceInner}>
                <IconTile
                  iconName="message-square"
                  hue="sage"
                  size={48}
                  iconSize={20}
                  style={styles.resourceIcon}
                />
                <View style={styles.resourceBody}>
                  <Text
                    style={[
                      styles.resourceTitle,
                      {
                        color: palette.warm[50],
                        fontFamily: typography.fontFamily.sansMedium,
                      },
                    ]}
                  >
                    {"Text "}
                    <Text
                      style={{ fontFamily: typography.fontFamily.monoMedium }}
                    >
                      HOME
                    </Text>
                    {" to "}
                    <Text
                      style={{ fontFamily: typography.fontFamily.monoMedium }}
                    >
                      741741
                    </Text>
                  </Text>
                  <Text
                    style={[
                      styles.resourceCaption,
                      { color: palette.warm[400] },
                    ]}
                  >
                    Crisis Text Line · Free SMS
                  </Text>
                </View>
                <AppIcon
                  name="arrow-right"
                  size={16}
                  color={palette.warm[500]}
                />
              </View>
            </GlassCard>
          </TouchableOpacity>

          {numberToDial?.resource === "text" ? <DialCard {...numberToDial} /> : null}

          {/* 988 online chat */}
          <TouchableOpacity
            testID="chat-988-button"
            onPress={onChatOnline}
            accessibilityRole="button"
            accessibilityLabel="Chat online with the 988 Lifeline"
            activeOpacity={0.85}
            style={styles.resourceTouchable}
          >
            <GlassCard radius={20} style={styles.glassResource}>
              <View style={styles.resourceInner}>
                <IconTile
                  iconName="message-circle"
                  hue="lavender"
                  size={48}
                  iconSize={20}
                  style={styles.resourceIcon}
                />
                <View style={styles.resourceBody}>
                  <Text
                    style={[
                      styles.resourceTitle,
                      {
                        color: palette.warm[50],
                        fontFamily: typography.fontFamily.sansMedium,
                      },
                    ]}
                  >
                    Chat online with 988
                  </Text>
                  <Text
                    style={[
                      styles.resourceCaption,
                      { color: palette.warm[400] },
                    ]}
                  >
                    In your browser, no phone needed
                  </Text>
                </View>
                <AppIcon
                  name="arrow-right"
                  size={16}
                  color={palette.warm[500]}
                />
              </View>
            </GlassCard>
          </TouchableOpacity>

          {/* International resources */}
          <TouchableOpacity
            testID="international-button"
            onPress={onInternational}
            accessibilityRole="button"
            accessibilityLabel="International resources, find help in your country"
            activeOpacity={0.85}
            style={styles.resourceTouchable}
          >
            <GlassCard radius={20} style={styles.glassResource}>
              <View style={styles.resourceInner}>
                <IconTile
                  iconName="globe"
                  hue="aurora"
                  size={48}
                  iconSize={20}
                  style={styles.resourceIcon}
                />
                <View style={styles.resourceBody}>
                  <Text
                    style={[
                      styles.resourceTitle,
                      {
                        color: palette.warm[50],
                        fontFamily: typography.fontFamily.sansMedium,
                      },
                    ]}
                  >
                    International resources
                  </Text>
                  <Text
                    style={[
                      styles.resourceCaption,
                      { color: palette.warm[400] },
                    ]}
                  >
                    Find help in your country
                  </Text>
                </View>
                <AppIcon
                  name="arrow-right"
                  size={16}
                  color={palette.warm[500]}
                />
              </View>
            </GlassCard>
          </TouchableOpacity>

          {/*
            The user's own trusted person.

            Deliberately LAST in this list. 988 is staffed by trained crisis
            counsellors; a personal contact is not, and must never displace it
            visually. This entry exists so the contact the user recorded is
            actually reachable — before this, nothing in the app ever read it.

            The user taps it themselves. Solace does not dial anyone
            automatically, and `EmergencyContactScreen` now says so.
          */}
          {emergencyContact ? (
            <TouchableOpacity
              testID="emergency-contact-button"
              onPress={onCallEmergencyContact}
              accessibilityRole="button"
              accessibilityLabel={`Call ${emergencyContact.name}, your emergency contact`}
              activeOpacity={0.85}
              style={styles.resourceTouchable}
            >
              <GlassCard radius={20} style={styles.glassResource}>
                <View style={styles.resourceInner}>
                  <IconTile
                    iconName="user-round"
                    hue="sage"
                    size={48}
                    iconSize={20}
                    style={styles.resourceIcon}
                  />
                  <View style={styles.resourceBody}>
                    <Text
                      style={[
                        styles.resourceTitle,
                        {
                          color: palette.warm[50],
                          fontFamily: typography.fontFamily.sansMedium,
                        },
                      ]}
                    >
                      {emergencyContact.name}
                    </Text>
                    <Text
                      style={[
                        styles.resourceCaption,
                        { color: palette.warm[400] },
                      ]}
                    >
                      {emergencyContact.relationship
                        ? `${emergencyContact.relationship} · your emergency contact`
                        : "Your emergency contact"}
                    </Text>
                  </View>
                  <AppIcon
                    name="phone"
                    size={16}
                    color={palette.warm[500]}
                  />
                </View>
              </GlassCard>
            </TouchableOpacity>
          ) : null}
          {numberToDial?.resource === "contact" ? <DialCard {...numberToDial} /> : null}
          {onEditEmergencyContact ? (
            <TouchableOpacity
              testID="edit-emergency-contact"
              onPress={onEditEmergencyContact}
              accessibilityRole="button"
              style={styles.editContact}
            >
              <Text
                style={{
                  color: palette.aurora[300],
                  fontFamily: typography.fontFamily.sansMedium,
                }}
              >
                {emergencyContact
                  ? "Change your emergency contact"
                  : "Add someone you trust to this page"}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Talk to AI fallback */}
        {onStartChat ? (
        <GlassCard
          testID="talk-to-solace-card"
          radius={20}
          style={styles.fallbackCard}
        >
          <View style={styles.fallbackRow}>
            <View
              style={styles.fallbackBadgeWrap}
              accessibilityElementsHidden aria-hidden
              importantForAccessibility="no-hide-descendants"
            >
              <LinearGradient
                colors={[
                  palette.sage[300],
                  palette.aurora[300],
                  palette.lavender[300],
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.fallbackBadge}
              />
              <View style={styles.fallbackBadgeIcon}>
                <AppIcon
                  name="sparkles"
                  size={16}
                  color={palette.midnight[950]}
                />
              </View>
            </View>
            <View style={styles.fallbackBody}>
              <Text
                style={[
                  styles.fallbackTitle,
                  {
                    color: palette.warm[50],
                    fontFamily: typography.fontFamily.sansMedium,
                  },
                ]}
              >
                Or talk to Solace
              </Text>
              <Text
                style={[styles.fallbackBodyText, { color: palette.warm[400] }]}
              >
                If you’re not ready for a person, I’m here to listen — no
                judgment.
              </Text>
            </View>
          </View>

          <TouchableOpacity
            testID="start-chat-button"
            onPress={onStartChat}
            accessibilityRole="button"
            accessibilityLabel="Start a conversation with Solace"
            activeOpacity={0.85}
            style={[
              styles.startChatButton,
              {
                backgroundColor: palette.opacity.white08,
                borderColor: palette.opacity.white10,
              },
            ]}
          >
            <Text
              style={[
                styles.startChatLabel,
                {
                  color: palette.warm[50],
                  fontFamily: typography.fontFamily.sansMedium,
                },
              ]}
            >
              Start a conversation
            </Text>
          </TouchableOpacity>
        </GlassCard>
        ) : null}

        {/* Dismiss link */}
        <TouchableOpacity
          testID="dismiss-link"
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="I am okay, dismiss"
          hitSlop={{ bottom: 8, left: 8, right: 8, top: 8 }}
          style={styles.dismissTouchable}
        >
          <Text style={[styles.dismissText, { color: palette.warm[500] }]}>
            I’m okay, dismiss
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
}

function DialCard({
  number,
  instruction,
  onCopy,
  isCopied = false,
}: NumberToDial): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View
      testID="number-to-dial"
      accessibilityLiveRegion="polite"
      style={[styles.dialCard, { borderColor: palette.peach[300] }]}
    >
      <Text
        style={{
          color: palette.warm[200],
          fontFamily: typography.fontFamily.sans,
          fontSize: 14,
          lineHeight: 20,
        }}
      >
        {instruction}
      </Text>
      <Text
        selectable
        style={[
          styles.dialNumber,
          { color: palette.warm[50], fontFamily: typography.fontFamily.monoMedium },
        ]}
      >
        {number}
      </Text>
      {onCopy ? (
        <TouchableOpacity
          testID="copy-number"
          onPress={onCopy}
          accessibilityRole="button"
          style={styles.copy}
        >
          <Text
            style={{ color: palette.peach[300], fontFamily: typography.fontFamily.sansMedium }}
          >
            {isCopied ? "Copied" : "Copy the number"}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles (alphabetically sorted)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  alertRegion: {
    alignItems: "center",
    alignSelf: "stretch",
  },
  blobWrap: {
    alignItems: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  closeButton: {
    alignItems: "center",
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  copy: { justifyContent: "center", minHeight: 44 },
  dialCard: { borderRadius: 20, borderWidth: 1, padding: 16 },
  dialNumber: { fontSize: 32, lineHeight: 42 },
  dismissText: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    textAlign: "center",
  },
  dismissTouchable: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    minHeight: 44,
    paddingVertical: 10,
  },
  editContact: { alignItems: "center", justifyContent: "center", minHeight: 44 },
  emergency: {
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emergencyText: { fontSize: 14, lineHeight: 20, textAlign: "center" },
  fallbackBadge: {
    borderRadius: 18,
    height: 36,
    width: 36,
  },
  fallbackBadgeIcon: {
    alignItems: "center",
    height: 36,
    justifyContent: "center",
    position: "absolute",
    width: 36,
  },
  fallbackBadgeWrap: {
    height: 36,
    width: 36,
  },
  fallbackBody: {
    flex: 1,
  },
  fallbackBodyText: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  fallbackCard: {
    marginTop: 16,
    padding: 16,
  },
  fallbackRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 12,
  },
  fallbackTitle: {
    fontSize: 13,
  },
  glassResource: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headline: {
    fontSize: 34,
    fontWeight: "300",
    lineHeight: 38,
    marginTop: 12,
    textAlign: "center",
  },
  headlineItalic: {
    fontSize: 34,
    fontStyle: "italic",
    lineHeight: 38,
  },
  heroBlock: {
    alignItems: "center",
    marginTop: 8,
  },
  peachFab: {
    alignItems: "center",
    borderRadius: 22,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  resourceBody: {
    flex: 1,
  },
  resourceCaption: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    lineHeight: 14,
    marginTop: 2,
  },
  resourceIcon: {
    flexShrink: 0,
  },
  resourceInner: {
    alignItems: "center",
    borderRadius: 19,
    flexDirection: "row",
    gap: 14,
    minHeight: 76,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  resourceTitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  resourceTouchable: {
    width: "100%",
  },
  resources: {
    gap: 12,
    marginTop: 28,
  },
  scroll: {
    paddingBottom: 36,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  shortHero: { marginTop: -56, paddingHorizontal: 52 },
  shortResources: { marginTop: 16 },
  startChatButton: {
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
    marginTop: 14,
    minHeight: 44,
  },
  startChatLabel: {
    fontSize: 12,
  },
  subtitle: {
    fontFamily: "Inter_400Regular",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
    maxWidth: 280,
    textAlign: "center",
  },
  topBar: {
    // On a short window the headline moves up beside the close button, and
    // would lie over it.
    alignItems: "flex-end",
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: 8,
    zIndex: 1,
  },
});

export default CrisisSupportScreen;
