/** Puts "Help" into the title bar of every page inside, unless the rail has it. */
import React from "react";
import { useNavigation, type NavigationProp } from "@react-navigation/native";

import { HelpContext } from "../../shared/layout/Help";
import { useIsWideWindow } from "../../shared/layout/layout";
import type { RootStackParamList } from "../../shared/types/navigation";

export function WithHelp({
  children,
  hasRail = true,
}: {
  children: React.ReactNode;
  /** Whether a wide window shows the rail beside these pages. */
  hasRail?: boolean;
}): React.ReactElement {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const isWide = useIsWideWindow();
  // Goes up until a navigator knows the name.
  const open = React.useCallback(
    () => navigation.navigate("CrisisModal", { screen: "CrisisSupport" }, { pop: true }),
    [navigation],
  );
  return (
    <HelpContext.Provider value={isWide && hasRail ? null : open}>{children}</HelpContext.Provider>
  );
}
