/** Taking your data with you, and erasing it. */
import React from "react";
import { Text } from "react-native";

import { Modal } from "../../../shared/components/molecules/overlays/Modal";
import { forgetHandedOver, handOverFile } from "../../../shared/platform/handOverFile";
import { getBackend } from "../../../shared/services/backend";
import { useTheme } from "../../../shared/theme/useTheme";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { localDateKey } from "../../../shared/utils/dates";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { useAuth } from "../../AuthContext";
import { forgetLock } from "../../LockProvider";
import { useRepositories } from "../../providers/RepositoryProvider";

/**
 * Erases everything on this device and signs out. Rejects, with everything
 * still there, when it cannot.
 */
export function useEraseDevice(): () => Promise<void> {
  const { eraseData } = useRepositories();
  const { signOut, user } = useAuth();
  return async () => {
    await eraseData();
    forgetHandedOver();
    await forgetLock(user?.id);
    const backend = getBackend();
    if (user && backend.mode === "remote") {
      try {
        // Only which conversations there are; their text was never here.
        await backend.conversations.clear(user.id);
      } catch (error) {
        logSilentFailure("conversations.clear", error);
      }
    }
    signOut();
  };
}

export function useDataSettings(): {
  exportData: () => void;
  askToErase: () => void;
  /** Has to be rendered for the question and any failure to show. */
  dialogs: React.ReactElement;
} {
  const repositories = useRepositories();
  const { user } = useAuth();
  const eraseDevice = useEraseDevice();
  const { palette } = useTheme();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const [asking, setAsking] = React.useState(false);

  const exportData = async (): Promise<void> => {
    try {
      await handOverFile(`solace-${localDateKey(Date.now())}.json`, await repositories.exportData());
    } catch (error) {
      reportWriteFailure({
        operation: "exportData",
        error,
        message: "We couldn't export your data. Please try again.",
      });
    }
  };
  const erase = async (): Promise<void> => {
    setAsking(false);
    try {
      await eraseDevice();
    } catch (error) {
      reportWriteFailure({
        operation: "eraseData",
        error,
        message: "Nothing was deleted. Please try again.",
      });
    }
  };

  return {
    askToErase: () => setAsking(true),
    dialogs: (
      <>
        <Modal
          visible={asking}
          isAlert
          title="Delete everything on this device?"
          onDismiss={() => setAsking(false)}
          actions={[
            { label: "Delete", onPress: () => void erase(), variant: "danger" },
            { label: "Keep my data", onPress: () => setAsking(false), variant: "primary" },
          ]}
        >
          <Text style={{ color: palette.warm[200], fontSize: 16, lineHeight: 23 }}>
            Your moods, journal, sleep, practices, thought records and settings are
            erased and cannot be brought back. You will be signed out.
            {user
              ? " Your account itself stays, and so do the conversations kept on our servers."
              : ""}
          </Text>
        </Modal>
        {failureToast}
      </>
    ),
    exportData: () => void exportData(),
  };
}
