/** Asks before something is deleted for good. */
import React from "react";
import { Text } from "react-native";

import { Modal } from "../../shared/components/molecules/overlays/Modal";
import { useTheme } from "../../shared/theme/useTheme";

export function ConfirmDelete({
  visible,
  title,
  text = "It cannot be brought back.",
  confirm = "Delete",
  onKeep,
  onDelete,
}: {
  visible: boolean;
  /** The question, e.g. "Delete this entry?" */
  title: string;
  text?: string;
  confirm?: string;
  onKeep: () => void;
  onDelete: () => void;
}): React.ReactElement {
  const { palette } = useTheme();
  return (
    <Modal
      visible={visible}
      isAlert
      testID="confirm-delete"
      title={title}
      onDismiss={onKeep}
      actions={[
        { label: confirm, onPress: onDelete, variant: "danger" },
        { label: "Keep it", onPress: onKeep, variant: "primary" },
      ]}
    >
      <Text style={{ color: palette.warm[200], fontSize: 16, lineHeight: 23 }}>{text}</Text>
    </Modal>
  );
}
