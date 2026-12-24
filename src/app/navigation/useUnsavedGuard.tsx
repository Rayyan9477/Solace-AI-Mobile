/** Asks before something someone wrote is thrown away, however they leave. */
import React from "react";
import { Text } from "react-native";
import {
  UNSTABLE_usePreventRemove as usePreventRemove,
  type NavigationProp,
} from "@react-navigation/native";

import { Modal } from "../../shared/components/molecules/overlays/Modal";
import { holdPage } from "../../shared/platform/leavingPage";
import { useTheme } from "../../shared/theme/useTheme";

type Navigation = Pick<
  NavigationProp<Record<string, object | undefined>>,
  "dispatch" | "goBack" | "isFocused"
>;

export interface UnsavedGuard {
  /** The question. Has to be rendered. */
  readonly dialog: React.ReactElement;
  /** Leaves without asking, for after saving. Goes back unless told otherwise. */
  readonly leave: (go?: () => void) => void;
}

/**
 * Covers going back in the app, by gesture or by the phone's button, the Back
 * button of a browser, and closing or reloading its tab.
 *
 * @param isDirty - there is something that is not saved
 * @param holdsBack - asked when someone is about to throw it away; true keeps
 *   them here this once. For words that sound like a crisis, where help opens.
 */
export function useUnsavedGuard(
  navigation: unknown,
  isDirty: boolean,
  holdsBack: () => boolean = () => false,
): UnsavedGuard {
  const { dispatch, goBack, isFocused } = navigation as Navigation;
  const { palette } = useTheme();
  /** How they wanted to leave when the question came up. */
  const [asking, setAsking] = React.useState<(() => void) | null>(null);
  /** Set once leaving is fine. Drawn first, so that nothing asks any more. */
  const [leaving, setLeaving] = React.useState<(() => void) | null>(null);
  const isGuarding = isDirty && !leaving;

  usePreventRemove(isGuarding, ({ data }) => setAsking(() => () => dispatch(data.action)));

  React.useEffect(() => {
    leaving?.();
  }, [leaving]);

  const latest = React.useRef({ goBack, isFocused });
  latest.current = { goBack, isFocused };
  React.useEffect(() => {
    if (!isGuarding) return undefined;
    return holdPage(() => {
      if (!latest.current.isFocused()) return false;
      setAsking(() => () => latest.current.goBack());
      return true;
    });
  }, [isGuarding]);

  const leave = React.useCallback((go?: () => void): void => {
    setLeaving(() => go ?? (() => latest.current.goBack()));
  }, []);

  const dialog = (
    <Modal
      visible={asking !== null}
      isAlert
      testID="discard-dialog"
      title="Leave without saving?"
      onDismiss={() => setAsking(null)}
      actions={[
        {
          label: "Don't save",
          onPress: () => {
            setAsking(null);
            if (!holdsBack()) leave(asking ?? undefined);
          },
          variant: "secondary",
        },
        { label: "Keep writing", onPress: () => setAsking(null), variant: "primary" },
      ]}
    >
      <Text style={{ color: palette.warm[200] }}>What you wrote will be gone.</Text>
    </Modal>
  );
  return { dialog, leave };
}
