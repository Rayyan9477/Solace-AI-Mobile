/** Signing out, and what happens to the diary on this device. */
import React from "react";
import { Platform, Text } from "react-native";

import { Modal } from "../../../shared/components/molecules/overlays/Modal";
import { useTheme } from "../../../shared/theme/useTheme";
import { useWriteFailureToast } from "../../../shared/utils/useWriteFailureToast";
import { useAuth } from "../../AuthContext";
import { useEraseDevice } from "./DataSettings";

export function useSignOut(): { ask: () => void; dialog: React.ReactElement } {
  const { signOut } = useAuth();
  const { palette } = useTheme();
  const eraseDevice = useEraseDevice();
  const { reportWriteFailure, failureToast } = useWriteFailureToast();
  const [asking, setAsking] = React.useState(false);
  const place = Platform.OS === "web" ? "in this browser" : "on this device";

  const erase = async (): Promise<void> => {
    setAsking(false);
    try {
      await eraseDevice();
    } catch (error) {
      reportWriteFailure({
        operation: "eraseData",
        error,
        message: "Nothing was erased, and you are still signed in. Please try again.",
      });
    }
  };

  return {
    ask: () => setAsking(true),
    dialog: (
      <>
        <Modal
          visible={asking}
          isAlert
          title="Sign out?"
          onDismiss={() => setAsking(false)}
          actions={[
            { label: "Stay", onPress: () => setAsking(false), variant: "secondary" },
            { label: "Erase and sign out", onPress: () => void erase(), variant: "secondary" },
            {
              label: "Sign out",
              onPress: () => {
                setAsking(false);
                signOut();
              },
              variant: "primary",
            },
          ]}
        >
          <Text style={{ color: palette.warm[200], fontSize: 16, lineHeight: 24 }}>
            What you wrote and logged stays {place}, for when you come back. If other people use it
            too, erase it. It can&apos;t be brought back then, because there is no other copy.
          </Text>
        </Modal>
        {failureToast}
      </>
    ),
  };
}
