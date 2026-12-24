/** Agreeing to the documents: before the app opens, or again when they change. */
import React from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { ConsentScreen } from "../../features/auth/screens/ConsentScreen";
import { ScreenContainer } from "../../shared/components/atoms/layout";
import { CrisisLink } from "../../shared/components/molecules/feedback/CrisisLink";
import { ScreenSkeleton } from "../../shared/components/primitives/ScreenSkeleton";
import type { RootStackParamList } from "../../shared/types/navigation";
import { useAuth } from "../AuthContext";
import { closeFlow } from "./closeFlow";

function useConsentForm(onAccepted?: () => void): {
  loading: boolean;
  errorMessage?: string;
  accept: (choices: { crisisContact: boolean }) => void;
} {
  const { acceptConsents } = useAuth();
  const [loading, setLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string>();
  return {
    accept: (choices) => {
      setLoading(true);
      setErrorMessage(undefined);
      void acceptConsents(choices).then((result) => {
        setLoading(false);
        if (result.ok) onAccepted?.();
        else setErrorMessage(result.message);
      });
    },
    errorMessage,
    loading,
  };
}

/** The first time. The app opens by itself once this is accepted. */
export function ConsentGate({
  navigation,
}: NativeStackScreenProps<RootStackParamList, "ConsentFlow">): React.ReactElement {
  const { isCheckingConsent, signOut } = useAuth();
  const { accept, ...form } = useConsentForm();
  const openCrisisSupport = (): void =>
    navigation.navigate("CrisisModal", { screen: "CrisisSupport" });
  if (isCheckingConsent) {
    return (
      <ScreenContainer testID="checking-account">
        <ScreenSkeleton testID="checking-account-skeleton" />
        <CrisisLink onPress={openCrisisSupport} />
      </ScreenContainer>
    );
  }
  return (
    <ConsentScreen
      {...form}
      onAccept={accept}
      onDecline={signOut}
      onCrisisSupport={openCrisisSupport}
    />
  );
}

/** Asked while chatting, over the conversation, so that nothing typed is lost. */
export function ConsentAgain({
  navigation,
}: NativeStackScreenProps<RootStackParamList, "ConsentModal">): React.ReactElement {
  const { accept, ...form } = useConsentForm(() => closeFlow(navigation));
  return (
    <ConsentScreen
      {...form}
      declineLabel="Not now"
      onAccept={accept}
      onDecline={() => closeFlow(navigation)}
      onCrisisSupport={() => navigation.navigate("CrisisModal", { screen: "CrisisSupport" })}
    />
  );
}
