/** What someone agrees to before using Solace, and one thing they may refuse. */
import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { Button } from "@/shared/components/atoms/buttons/Button";
import { AppIcon } from "@/shared/components/atoms/display/AppIcon";
import { MainButton } from "@/shared/components/molecules/steps/Steps";
import { Modal } from "@/shared/components/molecules/overlays/Modal";
import { LEGAL_DOCUMENTS, type LegalDocument } from "@/shared/content/legal";
import { useTheme } from "@/shared/theme/useTheme";
import { AuthForm, FormMessage } from "../components/AuthForm";
import { a11yState, SUBHEADING } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

export interface ConsentScreenProps {
  onAccept: (choices: { crisisContact: boolean }) => void;
  onCrisisSupport: () => void;
  /** Leaves without agreeing. */
  onDecline: () => void;
  declineLabel?: string;
  loading?: boolean;
  errorMessage?: string;
  notice?: string;
}

export function ConsentScreen({
  onAccept,
  onCrisisSupport,
  onDecline,
  declineLabel = "Not now, sign me out",
  loading = false,
  errorMessage,
  notice,
}: ConsentScreenProps): React.ReactElement {
  const [accepted, setAccepted] = useState<readonly string[]>([]);
  const [crisisContact, setCrisisContact] = useState(false);
  const [reading, setReading] = useState<LegalDocument | null>(null);
  const toggle = (id: string): void =>
    setAccepted((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  const isComplete = LEGAL_DOCUMENTS.every(({ id }) => accepted.includes(id));

  return (
    <AuthForm
      testID="consent-screen"
      headline="Three things to know"
      subtitle="They are short. Please read them, then tick the ones you agree with. You need all three to go on."
      onCrisisSupport={onCrisisSupport}
      footer={
        <>
          <MainButton
            testID="accept-button"
            label="Agree and continue"
            disabled={!isComplete}
            loading={loading}
            accessibilityHint={isComplete ? undefined : "Tick all three to continue"}
            onPress={() => onAccept({ crisisContact })}
          />
          <Button
            testID="decline-button"
            label={declineLabel}
            variant="ghost"
            fullWidth
            disabled={loading}
            onPress={onDecline}
          />
        </>
      }
    >
      {notice ? <FormMessage>{notice}</FormMessage> : null}
      {LEGAL_DOCUMENTS.map((document) => (
        <Choice
          key={document.id}
          testID={`consent-${document.id}`}
          title={document.title}
          text={document.summary}
          isChecked={accepted.includes(document.id)}
          onToggle={() => toggle(document.id)}
          onRead={() => setReading(document)}
        />
      ))}
      <Choice
        testID="consent-crisis-contact"
        title="Optional: contact me in a crisis"
        text="If a conversation suggests I may be in danger, someone from the care team may see my name and contact details and get in touch. Everything works the same without this."
        isChecked={crisisContact}
        onToggle={() => setCrisisContact((on) => !on)}
      />
      {errorMessage ? <FormMessage isError>{errorMessage}</FormMessage> : null}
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

export function LegalText({ document }: { document: LegalDocument }): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View testID={`legal-${document.id}`}>
      {document.sections.map(({ heading, text }) => (
        <View key={heading} style={styles.section}>
          <Text
            {...SUBHEADING}
            aria-level={3}
            style={{ color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium, fontSize: 16 }}
          >
            {heading}
          </Text>
          <Text
            style={{
              color: palette.warm[200],
              fontFamily: typography.fontFamily.sans,
              fontSize: 16,
              lineHeight: 24,
            }}
          >
            {text}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Choice({
  title,
  text,
  isChecked,
  onToggle,
  onRead,
  testID,
}: {
  title: string;
  text: string;
  isChecked: boolean;
  onToggle: () => void;
  onRead?: () => void;
  testID: string;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View
      style={[
        styles.choice,
        {
          backgroundColor: palette.midnight[800],
          borderColor: isChecked ? palette.sage[300] : palette.midnight[600],
        },
      ]}
    >
      <TouchableOpacity
        testID={testID}
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityLabel={`${title}. ${text}`}
        {...a11yState({ checked: isChecked }, "checkbox")}
        style={styles.choiceRow}
      >
        <View
          style={[
            styles.box,
            {
              backgroundColor: isChecked ? palette.sage[300] : "transparent",
              borderColor: isChecked ? palette.sage[300] : palette.warm[400],
            },
          ]}
        >
          {isChecked ? <AppIcon name="check" size={16} color={palette.midnight[950]} /> : null}
        </View>
        <View style={styles.choiceText}>
          <Text style={{ color: palette.warm[50], fontFamily: typography.fontFamily.sansMedium, fontSize: 16 }}>
            {title}
          </Text>
          <Text style={{ color: palette.warm[200], fontFamily: typography.fontFamily.sans, lineHeight: 20 }}>
            {text}
          </Text>
        </View>
      </TouchableOpacity>
      {onRead ? (
        <TouchableOpacity
          testID={`${testID}-read`}
          onPress={onRead}
          accessibilityRole="button"
          accessibilityLabel={`Read: ${title}`}
          style={styles.read}
        >
          <Text style={{ color: palette.aurora[300], fontFamily: typography.fontFamily.sansMedium }}>
            Read the full text
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    borderRadius: shape.mark,
    borderWidth: 2,
    height: 26,
    justifyContent: "center",
    width: 26,
  },
  choice: { borderRadius: shape.card, borderWidth: 1, padding: 16 },
  choiceRow: { flexDirection: "row", gap: 14 },
  choiceText: { flex: 1, gap: 4 },
  read: { alignSelf: "flex-start", justifyContent: "center", marginLeft: 40, minHeight: 44 },
  section: { gap: 4, marginBottom: 16 },
});
