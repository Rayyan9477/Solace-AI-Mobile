/** The few movements of the app, on React Native's own `Animated`. */
import { createElement, forwardRef, useEffect, useState, type ComponentType } from "react";
import { Animated, Easing, Platform, type EasingFunction } from "react-native";

/** Phones can move and fade off the JavaScript thread; browsers cannot. */
export const nativeDriver = Platform.OS !== "web";

const EASE = Easing.inOut(Easing.quad);

/**
 * A number that glides to `to`, and is there at once when `duration` is 0.
 * `native` is for values that only move or fade something.
 */
export function useGlide(
  to: number,
  {
    duration,
    from = to,
    easing = EASE,
    native = false,
  }: { duration: number; from?: number; easing?: EasingFunction; native?: boolean },
): Animated.Value {
  const [value] = useState(() => new Animated.Value(from));
  useEffect(() => {
    if (duration === 0) {
      value.setValue(to);
      return undefined;
    }
    const glide = Animated.timing(value, {
      toValue: to,
      duration,
      easing,
      useNativeDriver: native && nativeDriver,
    });
    glide.start();
    return () => glide.stop();
  }, [value, to, duration, easing, native]);
  return value;
}

/**
 * A number that runs from `from` to `to` again and again while `isOn`, and
 * rests at `from` otherwise. With `andBack` it returns instead of jumping.
 * `duration` is for one way.
 */
export function useLoop(
  isOn: boolean,
  {
    from,
    to,
    duration,
    easing = EASE,
    andBack = false,
    delay = 0,
    native = false,
  }: {
    from: number;
    to: number;
    duration: number;
    easing?: EasingFunction;
    andBack?: boolean;
    delay?: number;
    native?: boolean;
  },
): Animated.Value {
  const [value] = useState(() => new Animated.Value(from));
  useEffect(() => {
    if (!isOn) {
      value.setValue(from);
      return undefined;
    }
    const step = (toValue: number) =>
      Animated.timing(value, {
        toValue,
        duration,
        easing,
        isInteraction: false,
        useNativeDriver: native && nativeDriver,
      });
    const loop = Animated.loop(andBack ? Animated.sequence([step(to), step(from)]) : step(to));
    const start = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [value, isOn, from, to, duration, easing, andBack, delay, native]);
  return value;
}

/** An SVG shape whose props can be animated. */
export function animatedSvg<P extends object>(Shape: ComponentType<P>) {
  // `Animated` adds `collapsable`, which browsers reject on an SVG element.
  const Plain = forwardRef<unknown, P & { collapsable?: boolean }>(
    ({ collapsable: _, ...props }, ref) => createElement(Shape, { ...(props as P), ref }),
  );
  Plain.displayName = "AnimatedSvg";
  return Animated.createAnimatedComponent(Plain);
}
