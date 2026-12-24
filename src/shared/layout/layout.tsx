/**
 * How much room a screen has.
 *
 * @description Screens do not always fill the window: beside the navigation
 *   rail or inside a dialog they get less. Whatever takes the room says so
 *   with {@link LayoutWidth}, and screens ask {@link useLayoutWidth}.
 */
import React from "react";
import { useWindowDimensions } from "react-native";

/** From here on there is a navigation rail, and dialogs instead of full screens. */
export const WIDE_WINDOW = 840;
/** From here on a screen has room for two columns. */
export const TWO_COLUMNS = 760;
/** Below this a dialog has no use for a margin. */
export const SHORT_WINDOW = 520;
export const RAIL_WIDTH = 96;

const WidthContext = React.createContext<number | null>(null);

export function LayoutWidth({
  width,
  children,
}: {
  width: number;
  children: React.ReactNode;
}): React.ReactElement {
  return <WidthContext.Provider value={width}>{children}</WidthContext.Provider>;
}

/** Width available to the current screen. */
export function useLayoutWidth(): number {
  const window = useWindowDimensions();
  return React.useContext(WidthContext) ?? window.width;
}

/** Whether the window itself is wide enough for the desktop layout. */
export function useIsWideWindow(): boolean {
  return useWindowDimensions().width >= WIDE_WINDOW;
}

/** A phone held sideways: every line of height counts. */
export function useIsShortWindow(): boolean {
  return useWindowDimensions().height < SHORT_WINDOW;
}

/** Whether the current screen has room for two columns. */
export function useHasTwoColumns(): boolean {
  return useLayoutWidth() >= TWO_COLUMNS;
}
