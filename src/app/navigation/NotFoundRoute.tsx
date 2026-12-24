import React from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import { NotFound404Screen } from "../../features/errors/screens/NotFound404Screen";
import type { RootStackParamList } from "../../shared/types/navigation";
import { closeFlow } from "./closeFlow";

/** For a mistyped, shortened or outdated address. */
export function NotFoundRoute({
  navigation,
}: NativeStackScreenProps<RootStackParamList, "NotFound">): React.ReactElement {
  const leave = (): void => closeFlow(navigation);
  return (
    <NotFound404Screen
      onBack={leave}
      onBackHome={leave}
      onCrisisSupport={() => navigation.navigate("CrisisModal", { screen: "CrisisSupport" })}
    />
  );
}
