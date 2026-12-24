/**
 * Crisis Stack Navigator (Sprint 9 Wave 2).
 *
 * Root-mounted modal stack — reachable from any screen via classifier triggers
 * (chat / journal) or explicit "I'm in crisis" affordances (account settings,
 * floating button). Always-on-top, dismissible by user.
 *
 * Routes:
 *   CrisisSupport        — cosmic prototype #12 reskin (Wave 1)
 *   EmergencyContact     — emergency contact form (preserved)
 */

import React from "react";
import { Linking, Platform } from "react-native";
import type { NavigationProp } from "@react-navigation/native";
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from "@react-navigation/native-stack";
import type { CrisisStackParamList, RootStackParamList } from "../../../shared/types/navigation";

import { CrisisSupportScreen } from "../../../features/crisis/screens/CrisisSupportScreen";
import { EmergencyContactScreen } from "../../../features/crisis/screens/EmergencyContactScreen";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { useAuth } from "../../AuthContext";
import { noteHelpOpened } from "../../recentCrisis";
import { useStoredData } from "../useStoredData";
import { closeFlow } from "../closeFlow";
import type {
  CrisisEmergencyContact,
  CrisisSupportScreenProps,
  NumberToDial,
} from "../../../features/crisis/screens/CrisisSupportScreen";

/** Settings key written by `EmergencyContactScreen`. */
const EMERGENCY_CONTACT_KEY = "emergencyContact";

/**
 * The saved contact, or undefined when there is nobody who could be called.
 * Never throws: unusable data must not take the crisis page down with it.
 */
function parseContact(stored: string | null): CrisisEmergencyContact | undefined {
  if (typeof stored !== "string") return undefined;
  try {
    const { name, phone, relationship } = JSON.parse(stored) as Partial<CrisisEmergencyContact>;
    if (!name?.trim() || !phone?.trim()) return undefined;
    return { name, phone, relationship: relationship ?? "" };
  } catch (error) {
    logSilentFailure("JSON.parse(emergencyContact)", error);
    return undefined;
  }
}

const Stack = createNativeStackNavigator<CrisisStackParamList>();

/** @returns whether the device took it; browsers never tell */
async function openCrisisResource(url: string, resource: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch (error) {
    logSilentFailure("Linking.openURL", error, { resource });
    return false;
  }
}

/**
 * Opens the phone or messages app, and shows the number as well wherever that
 * may have done nothing.
 */
function useDialing(): {
  numberToDial?: NumberToDial;
  dial: (url: string, dialable: Pick<NumberToDial, "resource" | "number" | "instruction">) => void;
} {
  React.useEffect(noteHelpOpened, []);
  const [shown, setShown] = React.useState<NumberToDial>();
  const dial = (
    url: string,
    dialable: Pick<NumberToDial, "resource" | "number" | "instruction">,
  ): void => {
    const show = (): void => setShown({ ...dialable, onCopy: copyOf(dialable) });
    if (Platform.OS === "web") show();
    void openCrisisResource(url, dialable.resource).then((opened) => {
      if (!opened) show();
    });
  };
  const copyOf = (
    dialable: Pick<NumberToDial, "resource" | "number" | "instruction">,
  ): (() => void) | undefined => {
    const clipboard = Platform.OS === "web" ? globalThis.navigator?.clipboard : undefined;
    if (!clipboard) return undefined;
    return () => {
      clipboard.writeText(dialable.number).then(
        () => setShown((current) => current && { ...current, isCopied: true }),
        (error: unknown) => logSilentFailure("clipboard.writeText", error),
      );
    };
  };
  return { dial, numberToDial: shown };
}

const LIFELINE = {
  instruction: "If no call has started, dial this from any phone in the US:",
  number: "988",
  resource: "call",
} as const;

const EMERGENCY = {
  instruction: "If no call has started, dial this, or your local emergency number:",
  number: "911",
  resource: "emergency",
} as const;

const VIOLENCE = {
  instruction: "If no call has started, dial this from any phone in the US:",
  number: "1-800-799-7233",
  resource: "violence",
} as const;

const ASSAULT = { ...VIOLENCE, number: "1-800-656-4673", resource: "assault" } as const;

const publicResources = (
  dial: ReturnType<typeof useDialing>["dial"],
): Pick<
  CrisisSupportScreenProps,
  | "onCallAssaultLine"
  | "onCallEmergency"
  | "onCallHotline"
  | "onCallViolenceLine"
  | "onChatOnline"
  | "onInternational"
  | "onTextLine"
> => ({
  onCallAssaultLine: () => dial("tel:18006564673", ASSAULT),
  onCallEmergency: () => dial("tel:911", EMERGENCY),
  onCallHotline: () => dial("tel:988", LIFELINE),
  onCallViolenceLine: () => dial("tel:18007997233", VIOLENCE),
  onChatOnline: () =>
    void openCrisisResource("https://988lifeline.org/chat/", "lifeline-chat"),
  onInternational: () =>
    void openCrisisResource("https://findahelpline.com", "findahelpline"),
  onTextLine: () =>
    dial("sms:741741?&body=HOME", {
      instruction: "If no message has opened, text HOME from any US phone to:",
      number: "741741",
      resource: "text",
    }),
});

function CrisisSupportRoute({
  navigation,
  route,
}: NativeStackScreenProps<CrisisStackParamList, "CrisisSupport">): React.ReactElement {
  const { hasCompletedOnboarding, hasConsented, isAuthenticated } = useAuth();
  const isInApp = isAuthenticated && hasConsented && hasCompletedOnboarding;
  const { dial, numberToDial } = useDialing();
  // Shown again on return, so that a contact just added is there.
  const emergencyContact =
    useStoredData(async ({ settings }) => ({
      contact: parseContact(await settings.getValue(EMERGENCY_CONTACT_KEY)),
    }))?.contact;
  const root = navigation.getParent<NavigationProp<RootStackParamList>>();

  return (
    <CrisisSupportScreen
      numberToDial={numberToDial ?? (route.params?.called ? LIFELINE : undefined)}
      emergencyContact={emergencyContact}
      onCallEmergencyContact={() => {
        if (!emergencyContact) return;
        dial(`tel:${emergencyContact.phone}`, {
          instruction: `If no call has started, dial ${emergencyContact.name} from any phone:`,
          number: emergencyContact.phone,
          resource: "contact",
        });
      }}
      // Without an account open there is nowhere of one's own to save it.
      onEditEmergencyContact={
        isAuthenticated ? () => navigation.navigate("EmergencyContact") : undefined
      }
      onClose={() => closeFlow(navigation)}
      {...publicResources(dial)}
      onStartChat={
        isInApp && root
          ? () => {
              closeFlow(navigation);
              // Back to the open conversation if there is one, else to the list.
              root.navigate("MainFlow", { screen: "ChatTab" }, { pop: true });
            }
          : undefined
      }
      onDismiss={() => closeFlow(navigation)}
    />
  );
}

/** Over the lock: every way to reach a person, and nothing about the owner. */
export function PublicCrisisSupport({ onClose }: { onClose: () => void }): React.ReactElement {
  const { dial, numberToDial } = useDialing();
  return (
    <CrisisSupportScreen
      numberToDial={numberToDial}
      onClose={onClose}
      onDismiss={onClose}
      {...publicResources(dial)}
    />
  );
}

function EmergencyContactRoute({
  navigation,
}: NativeStackScreenProps<CrisisStackParamList, "EmergencyContact">): React.ReactElement {
  return <EmergencyContactScreen onSaved={() => closeFlow(navigation)} />;
}

export function CrisisStack(): React.ReactElement {
  const { isAuthenticated } = useAuth();
  return (
    <Stack.Navigator
      initialRouteName="CrisisSupport"
      screenOptions={{
        headerShown: false,
        animation: "slide_from_bottom",
        gestureEnabled: true,
      }}
    >
      <Stack.Screen name="CrisisSupport" component={CrisisSupportRoute} />
      {isAuthenticated ? (
        <Stack.Screen name="EmergencyContact" component={EmergencyContactRoute} />
      ) : null}
    </Stack.Navigator>
  );
}
