/** Taking your data with you, and erasing it. */
import React from "react";
import { Platform, Share, Text } from "react-native";

import { Modal } from "../../../shared/components/molecules/overlays/Modal";
import { getBackend } from "../../../shared/services/backend";
import { useTheme } from "../../../shared/theme/useTheme";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { localDateKey } from "../../../shared/utils/dates";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { useAuth } from "../../AuthContext";
import { useRepositories } from "../../providers/RepositoryProvider";

/** Saves a file in a browser; opens the share sheet on a phone. */
async function handOver(json: string): Promise<void> {
  if (Platform.OS !== "web") {
    await Share.share({ message: json, title: "Solace data" });
    return;
  }
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `solace-${localDateKey(Date.now())}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Erases everything on this device and signs out. Rejects, with everything
 * still there, when it cannot.
 */
export function useEraseDevice(): () => Promise<void> {
  const { eraseData } = useRepositories();
  const { signOut, user } = useAuth();
  return async () => {
    await eraseData();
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
      await handOver(await repositories.exportData());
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
            { label: "Keep my data", onPress: () => setAsking(false), variant: "secondary" },
            { label: "Delete", onPress: () => void erase(), variant: "primary" },
          ]}
        >
          <Text style={{ color: palette.warm[200] }}>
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
