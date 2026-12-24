import React from "react";

import { watchOnline } from "./isOnline";

export function useIsOnline(): boolean {
  const [isOnline, setIsOnline] = React.useState(true);
  React.useEffect(() => watchOnline(setIsOnline), []);
  return isOnline;
}
