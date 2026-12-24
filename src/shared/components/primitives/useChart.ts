/** What every chart needs: the room it has, and what is being pointed at. */
import React from "react";
import type { GestureResponderEvent, LayoutChangeEvent } from "react-native";

/** The width a chart really gets; `fallback` until the first layout. */
export function useMeasuredWidth(fallback: number): {
  width: number;
  onLayout: (event: LayoutChangeEvent) => void;
} {
  const [width, setWidth] = React.useState(fallback);
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const measured = Math.floor(event.nativeEvent.layout.width);
    if (measured > 0) setWidth(measured);
  }, []);
  return { onLayout, width };
}

interface PointerEvent {
  readonly nativeEvent: { readonly offsetX: number; readonly offsetY: number };
}

/**
 * Follows a mouse over a chart, or a finger on it.
 *
 * @description The chart's children must have `pointerEvents="none"`, since
 *   positions are measured from whatever is hit.
 */
export function useChartPointer(onPoint: (x: number, y: number) => void, onLeave: () => void) {
  const fromTouch = ({ nativeEvent }: GestureResponderEvent): void =>
    onPoint(nativeEvent.locationX, nativeEvent.locationY);
  return {
    onPointerLeave: onLeave,
    onPointerMove: ({ nativeEvent }: PointerEvent): void =>
      onPoint(nativeEvent.offsetX, nativeEvent.offsetY),
    onResponderGrant: fromTouch,
    onResponderMove: fromTouch,
    onStartShouldSetResponder: () => true,
  };
}
