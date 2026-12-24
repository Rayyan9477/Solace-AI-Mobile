/**
 * People to talk to, right now. The largest thing on it is the call to 988;
 * every other way stands below, one row each. Warm, and never red.
 */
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
import { GlassCard, IconTile, type IconTileHue } from "@/shared/components/primitives";
import { useIsShortWindow } from "@/shared/layout/layout";
import { PageHeader } from "@/shared/layout/PageHeader";
import { shape } from "@/shared/theme/shape";
import { useTheme } from "@/shared/theme/useTheme";
import { SUBHEADING } from "@/shared/utils/a11y";

const HEADLINE = "We’re here for you.";
const SUBTITLE = "You can talk to someone right now, at any time of day or night.";
/** The heading leads, so that one hears first what this page is. */
const ANNOUNCEMENT = `${HEADLINE} ${SUBTITLE}`;

/** The trusted person the user recorded on `EmergencyContactScreen`. */
export interface CrisisEmergencyContact {
  readonly name: string;
  readonly relationship: string;
  readonly phone: string;
}

/** A number to dial by hand, shown right below what was pressed. */
export interface NumberToDial {
  readonly resource: "call" | "text" | "contact" | "emergency" | "violence" | "assault";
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
  onCallHotline: () => void;
  onCallEmergency: () => void;
  onTextLine: () => void;
  /** The 988 Lifeline's own chat, for whoever cannot or does not want to call. */
  onChatOnline: () => void;
  onInternational: () => void;
  /** Lines for people whom someone is hurting. */
  onCallViolenceLine: () => void;
  onCallAssaultLine: () => void;
  /** Left out while none is saved: then nothing is shown in its place. */
  emergencyContact?: CrisisEmergencyContact;
  onCallEmergencyContact?: () => void;
  /** Add or change the trusted person. Left out where it cannot be saved. */
  onEditEmergencyContact?: () => void;
  /** Left out where there is no conversation to go to. */
  onStartChat?: () => void;
  onClose: () => void;
  onDismiss: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

function Way({
  hue,
  iconName,
  label,
  note,
  onPress,
  spoken,
  testID,
}: {
  hue: IconTileHue;
  iconName: string;
  label: string;
  note: string;
  onPress: () => void;
  /** Where it has to be read differently from how it is written. */
  spoken?: string;
  testID: string;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={spoken ?? `${label}. ${note}`}
      style={[styles.way, { backgroundColor: palette.midnight[700] }]}
    >
      <IconTile iconName={iconName} hue={hue} size={44} />
      <View style={styles.words}>
        <Text style={[styles.label, { color: palette.warm[50], fontFamily: typography.fontFamily.sansSemibold }]}>
          {label}
        </Text>
        <Text style={[styles.note, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
          {note}
        </Text>
      </View>
      <AppIcon name="chevron-right" size={20} color={palette.warm[200]} />
    </TouchableOpacity>
  );
}

export function CrisisSupportScreen({
  numberToDial,
  onCallHotline,
  onCallEmergency,
  onTextLine,
  onChatOnline,
  onInternational,
  onCallViolenceLine,
  onCallAssaultLine,
  emergencyContact,
  onCallEmergencyContact,
  onEditEmergencyContact,
  onStartChat,
  onClose,
  onDismiss,
  testID = "crisis-support-screen",
  style,
}: CrisisSupportScreenProps): React.ReactElement {
  const { palette, typography } = useTheme();
  const { display, sans, sansSemibold } = typography.fontFamily;
  // Sideways on a phone the numbers come before the words.
  const isShort = useIsShortWindow();

  // On every platform: iOS says nothing by itself, and hearing it twice is a
  // far smaller harm than not hearing it. Once, so that nothing interrupts it.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(ANNOUNCEMENT);
  }, []);

  const dialCard = (resource: NumberToDial["resource"]): React.ReactElement | null =>
    numberToDial?.resource === resource ? <DialCard {...numberToDial} /> : null;

  return (
    <ScreenContainer testID={testID} backgroundColor={palette.midnight[800]} style={style}>
      <PageHeader hideHelp onClose={onClose} leaveLabel="Close crisis support" />
      <ScrollView
        contentContainerStyle={[styles.scroll, isShort && styles.shortScroll]}
        showsVerticalScrollIndicator={false}
      >
        <View
          testID="crisis-alert-region"
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          style={styles.hero}
        >
          <Text
            testID="crisis-headline"
            accessibilityRole="header"
            style={[styles.headline, isShort && styles.shortHeadline, { color: palette.warm[50], fontFamily: display }]}
          >
            {HEADLINE}
          </Text>
          {isShort ? null : (
            <Text testID="crisis-subtitle" style={[styles.subtitle, { color: palette.warm[100], fontFamily: sans }]}>
              {SUBTITLE}
            </Text>
          )}
        </View>

        <TouchableOpacity
          testID="call-988-button"
          onPress={onCallHotline}
          accessibilityRole="button"
          accessibilityLabel="Call 988, Suicide and Crisis Lifeline, free, day and night"
          style={[styles.call, { backgroundColor: palette.peach[300] }]}
        >
          <AppIcon name="phone" size={28} color={palette.midnight[950]} />
          <View style={styles.words}>
            <Text style={[styles.callLabel, { color: palette.midnight[950], fontFamily: sansSemibold }]}>
              Call 988
            </Text>
            <Text style={[styles.note, { color: palette.midnight[950], fontFamily: sans }]}>
              Suicide & Crisis Lifeline. Free, day and night
            </Text>
          </View>
        </TouchableOpacity>
        {dialCard("call")}

        <TouchableOpacity
          testID="call-emergency-button"
          onPress={onCallEmergency}
          accessibilityRole="button"
          style={[styles.emergency, { borderColor: palette.peach[300] }]}
        >
          <Text style={[styles.label, { color: palette.warm[50], fontFamily: sans }]}>
            {"In danger right now? "}
            <Text style={{ color: palette.peach[300], fontFamily: sansSemibold }}>Call 911</Text>
            {" or your local emergency number."}
          </Text>
        </TouchableOpacity>
        {dialCard("emergency")}

        <Way
          testID="text-line-button"
          iconName="message-square"
          hue="sage"
          label="Text HOME to 741741"
          note="Crisis Text Line. Free"
          onPress={onTextLine}
        />
        {dialCard("text")}
        <Way
          testID="chat-988-button"
          iconName="message-circle"
          hue="lavender"
          label="Chat online with 988"
          note="In your browser, no phone needed"
          onPress={onChatOnline}
        />
        {/*
          Below the lines with trained people, which a friend must never take the
          place of. The person calls themselves: Solace calls nobody.
        */}
        {emergencyContact ? (
          <Way
            testID="emergency-contact-button"
            iconName="user-round"
            hue="sage"
            label={`Call ${emergencyContact.name}`}
            note={
              emergencyContact.relationship
                ? `${emergencyContact.relationship}, your emergency contact`
                : "Your emergency contact"
            }
            onPress={onCallEmergencyContact ?? onEditEmergencyContact ?? onClose}
          />
        ) : null}
        {dialCard("contact")}
        <Way
          testID="international-button"
          iconName="globe"
          hue="aurora"
          label="Outside the US"
          note="Find a line in your country"
          onPress={onInternational}
        />

        <Text
          {...SUBHEADING}
          style={[styles.section, { color: palette.warm[50], fontFamily: display }]}
        >
          If someone is hurting you
        </Text>
        <Way
          testID="violence-line-button"
          iconName="shield"
          hue="peach"
          label="Call 1-800-799-7233"
          note="National Domestic Violence Hotline. Free, day and night"
          onPress={onCallViolenceLine}
        />
        {dialCard("violence")}
        <Way
          testID="assault-line-button"
          iconName="shield"
          hue="peach"
          label="Call 1-800-656-4673"
          note="National Sexual Assault Hotline. Free, day and night"
          onPress={onCallAssaultLine}
        />
        {dialCard("assault")}

        {onEditEmergencyContact ? (
          <TouchableOpacity
            testID="edit-emergency-contact"
            onPress={onEditEmergencyContact}
            accessibilityRole="button"
            style={styles.link}
          >
            <Text style={[styles.label, { color: palette.aurora[300], fontFamily: sansSemibold }]}>
              {emergencyContact ? "Change your emergency contact" : "Add someone you trust to this page"}
            </Text>
          </TouchableOpacity>
        ) : null}

        {onStartChat ? (
          <GlassCard testID="talk-to-solace-card" variant="strong" style={styles.solace}>
            <Text style={[styles.label, { color: palette.warm[50], fontFamily: sansSemibold }]}>
              Not ready for a person?
            </Text>
            <Text style={[styles.note, { color: palette.warm[200], fontFamily: sans }]}>
              You can write to Solace for now. It is a computer program, and the people above are still
              there after.
            </Text>
            <TouchableOpacity
              testID="start-chat-button"
              onPress={onStartChat}
              accessibilityRole="button"
              accessibilityLabel="Write to Solace"
              style={[styles.chat, { borderColor: palette.warm[200] }]}
            >
              <Text style={[styles.label, { color: palette.warm[50], fontFamily: sansSemibold }]}>
                Write to Solace
              </Text>
            </TouchableOpacity>
          </GlassCard>
        ) : null}

        <TouchableOpacity
          testID="dismiss-link"
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="I’m okay for now, close"
          style={styles.link}
        >
          <Text style={[styles.label, { color: palette.warm[200], fontFamily: sans }]}>I’m okay for now</Text>
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
}

function DialCard({ number, instruction, onCopy, isCopied = false }: NumberToDial): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View
      testID="number-to-dial"
      accessibilityLiveRegion="polite"
      style={[styles.dial, { borderColor: palette.peach[300] }]}
    >
      <Text style={[styles.note, { color: palette.warm[100], fontFamily: typography.fontFamily.sans }]}>
        {instruction}
      </Text>
      <Text
        selectable
        style={[styles.number, { color: palette.warm[50], fontFamily: typography.fontFamily.sansSemibold }]}
      >
        {number}
      </Text>
      {onCopy ? (
        <TouchableOpacity testID="copy-number" onPress={onCopy} accessibilityRole="button" style={styles.copy}>
          <Text style={[styles.label, { color: palette.peach[300], fontFamily: typography.fontFamily.sansSemibold }]}>
            {isCopied ? "Copied" : "Copy the number"}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  call: {
    alignItems: "center",
    borderRadius: shape.card,
    flexDirection: "row",
    gap: 16,
    minHeight: 88,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  callLabel: { fontSize: 24, lineHeight: 30 },
  chat: {
    alignItems: "center",
    borderRadius: shape.pill,
    borderWidth: 1,
    justifyContent: "center",
    marginTop: 12,
    minHeight: 48,
  },
  copy: { justifyContent: "center", minHeight: 44 },
  dial: { borderRadius: shape.card, borderWidth: 1, gap: 4, padding: 16 },
  emergency: { borderRadius: shape.card, borderWidth: 1, justifyContent: "center", minHeight: 56, padding: 16 },
  headline: { fontSize: 32, lineHeight: 38 },
  hero: { gap: 6, marginBottom: 8 },
  label: { fontSize: 16, lineHeight: 22 },
  link: { alignItems: "center", justifyContent: "center", minHeight: 48 },
  note: { fontSize: 14, lineHeight: 20 },
  number: { fontSize: 28, letterSpacing: 0.5, lineHeight: 36 },
  scroll: { gap: 12, paddingBottom: 32, paddingHorizontal: 20 },
  section: { fontSize: 22, lineHeight: 28, marginTop: 12 },
  shortHeadline: { fontSize: 20, lineHeight: 26 },
  shortScroll: { gap: 8 },
  solace: { marginTop: 12, padding: 20 },
  subtitle: { fontSize: 17, lineHeight: 25 },
  way: {
    alignItems: "center",
    borderRadius: shape.card,
    flexDirection: "row",
    gap: 14,
    minHeight: 72,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  words: { flex: 1, gap: 2, minWidth: 0 },
});

export default CrisisSupportScreen;
