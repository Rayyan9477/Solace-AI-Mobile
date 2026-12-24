/** A way to write to the people behind Solace. */
import React from "react";
import { Linking, Text } from "react-native";

import { Modal } from "../../shared/components/molecules/overlays/Modal";
import { mailTo, supportEmail } from "../../shared/platform/support";
import { useTheme } from "../../shared/theme/useTheme";
import { logSilentFailure } from "../../shared/utils/logSilentFailure";

/**
 * @returns `ask` is null when this build has no address to write to. The dialog
 *   shows the address as well: many computers have no mail program set up.
 */
export function useWriteToUs(): {
  ask: (() => void) | null;
  /** About one reply. It is put into the mail, for the person to see or remove. */
  report: ((reply: string) => void) | null;
  dialog: React.ReactElement | null;
} {
  const { palette } = useTheme();
  const [subject, setSubject] = React.useState<{ reply?: string } | null>(null);
  const address = supportEmail();
  if (!address) return { ask: null, dialog: null, report: null };

  const reply = subject?.reply;
  const close = (): void => setSubject(null);
  const write = (): void => {
    close();
    const url =
      reply === undefined
        ? mailTo(address, "Question or feedback")
        : mailTo(address, "A reply that wasn't right", `What was wrong with it:\n\n\nThe reply:\n${reply}`);
    Linking.openURL(url).catch((error: unknown) => logSilentFailure("Linking.openURL", error));
  };
  return {
    ask: () => setSubject({}),
    dialog: (
      <Modal
        visible={subject !== null}
        title={reply === undefined ? "Write to us" : "Report this reply"}
        onDismiss={close}
        actions={[
          { label: "Close", onPress: close, variant: "secondary" },
          { label: "Open my mail", onPress: write, variant: "primary" },
        ]}
      >
        <Text style={{ color: palette.warm[200], fontSize: 16, lineHeight: 24 }}>
          {reply === undefined
            ? "Questions, ideas and problems are welcome. Write to "
            : "This opens a mail with the reply in it. You can change it before you send it to "}
          <Text selectable testID="support-address" style={{ color: palette.warm[50] }}>
            {address}
          </Text>
          .{"\n\n"}
          Nobody reads this address day and night. If you need someone now, use “Get help now”.
        </Text>
      </Modal>
    ),
    report: (text) => setSubject({ reply: text }),
  };
}
