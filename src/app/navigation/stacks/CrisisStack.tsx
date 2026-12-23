/**
 * Crisis Stack Navigator (Sprint 9 Wave 2).
 *
 * Root-mounted modal stack — reachable from any screen via classifier triggers
 * (chat / journal) or explicit "I'm in crisis" affordances (account settings,
 * floating button). Always-on-top, dismissible by user.
 *
 * Routes:
 *   CrisisSupport        — cosmic prototype #12 reskin (Wave 1)
 *   CrisisSupportAlert   — legacy "Crisis Pattern Detected" alert (preserved)
 *   EmergencyContact     — emergency contact form (preserved)
 */

import React from "react";
import { Linking } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  StackActions,
  type NavigationProp,
  type ParamListBase,
} from "@react-navigation/native";
import type { CrisisStackParamList } from "../../../shared/types/navigation";

import { CrisisSupportScreen } from "../../../features/crisis/screens/CrisisSupportScreen";
import { CrisisSupportAlertScreen } from "../../../features/crisis/screens/CrisisSupportAlertScreen";
import { EmergencyContactScreen } from "../../../features/crisis/screens/EmergencyContactScreen";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { useRepositories } from "../../providers/RepositoryProvider";
import type { CrisisEmergencyContact } from "../../../features/crisis/screens/CrisisSupportScreen";

/** Settings key written by `EmergencyContactScreen`. */
const EMERGENCY_CONTACT_KEY = "emergencyContact";

/**
 * Read the user's saved emergency contact.
 *
 * Before this existed the key was write-only: `EmergencyContactScreen` stored
 * a contact and nothing anywhere read it back, while the form promised the app
 * could reach that person. Returns undefined when none is saved or the stored
 * JSON is unusable — the crisis screen then simply omits the entry.
 *
 * @returns the contact, or undefined when there is nothing usable to show
 */
function useEmergencyContact(): CrisisEmergencyContact | undefined {
  const { settings, isReady } = useRepositories();
  const [contact, setContact] = React.useState<
    CrisisEmergencyContact | undefined
  >(undefined);

  React.useEffect(() => {
    if (!isReady) return;
    let cancelled = false;
    void (async () => {
      let raw: string | null = null;
      try {
        raw = await settings.getValue(EMERGENCY_CONTACT_KEY);
      } catch (error) {
        // A failed read must never block the crisis screen from rendering.
        logSilentFailure("settings.getValue(emergencyContact)", error);
        return;
      }
      if (cancelled || typeof raw !== "string") return;
      try {
        const parsed = JSON.parse(raw) as Partial<CrisisEmergencyContact>;
        // A contact with no number cannot be called, so it is not offered.
        if (!parsed.name?.trim() || !parsed.phone?.trim()) return;
        setContact({
          name: parsed.name,
          relationship: parsed.relationship ?? "",
          phone: parsed.phone,
        });
      } catch (error) {
        logSilentFailure("JSON.parse(emergencyContact)", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isReady, settings]);

  return contact;
}

const Stack = createNativeStackNavigator<CrisisStackParamList>();

/**
 * Open a crisis resource, recording the failure if the OS refuses.
 *
 * Phase 1.6 adds the breadcrumb only. A resource that will not open is a
 * safety gap, not a data-loss bug, and the right in-app fallback (show the
 * number as selectable text? offer the next resource down?) is crisis copy
 * that needs the line-by-line review DESIGN.md §13 requires — not something
 * to improvise here. Flagged for that review; until then a failed open is at
 * least no longer invisible.
 *
 * @param url - `tel:`, `sms:` or `https:` target
 * @param resource - stable identifier for the log
 */
function openCrisisResource(url: string, resource: string): void {
  Linking.openURL(url).catch((error: unknown) => {
    logSilentFailure("Linking.openURL", error, { resource, url });
  });
}

/**
 * Leave the crisis flow.
 *
 * Usually that is just "back". But if the session expired while this modal was
 * open, the flow underneath it is gone and there is nothing to go back to: the
 * close button would do nothing and strand the user here. The root's first
 * route is always the current flow (sign-in, onboarding or main), so go there.
 */
function closeCrisis(navigation: NavigationProp<ParamListBase>): void {
  if (navigation.canGoBack()) {
    navigation.goBack();
    return;
  }
  const root = navigation.getParent();
  const flow = root?.getState().routeNames[0];
  if (root && flow) root.dispatch(StackActions.replace(flow));
}

function CrisisSupportAlertRoute({ navigation }: any): React.ReactElement | null {
  return (
    <CrisisSupportAlertScreen
      visible
      onCrisisSupport={() => navigation.navigate("CrisisSupport")}
      onCallForHelp={() => {
        openCrisisResource("tel:988", "lifeline-988");
      }}
      onDismiss={() => closeCrisis(navigation)}
      onClose={() => closeCrisis(navigation)}
    />
  );
}

function CrisisSupportRoute({ navigation }: any): React.ReactElement {
  const emergencyContact = useEmergencyContact();

  return (
    <CrisisSupportScreen
      emergencyContact={emergencyContact}
      onCallEmergencyContact={() => {
        if (!emergencyContact) return;
        openCrisisResource(
          `tel:${emergencyContact.phone}`,
          "emergency-contact",
        );
      }}
      onClose={() => closeCrisis(navigation)}
      onCallHotline={() => {
        openCrisisResource("tel:988", "lifeline-988");
      }}
      onTextLine={() => {
        openCrisisResource("sms:741741?&body=HOME", "crisis-text-line");
      }}
      onInternational={() => {
        openCrisisResource("https://findahelpline.com", "findahelpline");
      }}
      onStartChat={() => closeCrisis(navigation)}
      onDismiss={() => closeCrisis(navigation)}
    />
  );
}

export function CrisisStack(): React.ReactElement {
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
      <Stack.Screen name="CrisisSupportAlert" component={CrisisSupportAlertRoute} />
      <Stack.Screen name="EmergencyContact" component={EmergencyContactScreen} />
    </Stack.Navigator>
  );
}
