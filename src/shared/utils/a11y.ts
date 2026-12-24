/**
 * State and value for screen readers, on every platform.
 *
 * @description React Native for the web ignores `accessibilityState` and
 *   `accessibilityValue`. Without this, nothing in a browser is ever announced
 *   as selected, checked, disabled or open.
 */
import {
  Platform,
  type AccessibilityRole,
  type AccessibilityState,
  type AccessibilityValue,
} from "react-native";

/** A button is pressed; only things like tabs and options are selected. */
const SELECTABLE_ROLES: readonly (AccessibilityRole | undefined)[] = ["tab"];

export function a11yState(
  state: AccessibilityState | undefined,
  role?: AccessibilityRole,
): object {
  if (Platform.OS !== "web") return { accessibilityState: state };
  const { busy, checked, disabled, expanded, selected } = state ?? {};
  return {
    "aria-busy": busy,
    "aria-checked": checked ?? (role === "radio" ? selected : undefined),
    "aria-disabled": disabled,
    "aria-expanded": expanded,
    ...(role === "radio"
      ? undefined
      : SELECTABLE_ROLES.includes(role)
        ? { "aria-selected": selected }
        : { "aria-pressed": role === "button" ? selected : undefined }),
  };
}

export function a11yValue(value: AccessibilityValue | undefined): object {
  if (Platform.OS !== "web") return { accessibilityValue: value };
  return {
    "aria-valuemax": value?.max,
    "aria-valuemin": value?.min,
    "aria-valuenow": value?.now,
    "aria-valuetext": value?.text,
  };
}

/**
 * The heading of a part of a page. The page's own heading has the first level,
 * which is what `accessibilityRole="header"` alone gives in a browser.
 */
export const SUBHEADING = {
  accessibilityRole: "header",
  "aria-level": 2,
} as { readonly accessibilityRole: "header" };
