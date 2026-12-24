import React from "react";

/**
 * True while the lock hides the app. Dialogs are drawn outside the page they
 * belong to, so they have to hide themselves.
 */
const CoveredContext = React.createContext(false);

export const CoveredProvider = CoveredContext.Provider;
export const useIsCovered = (): boolean => React.useContext(CoveredContext);
