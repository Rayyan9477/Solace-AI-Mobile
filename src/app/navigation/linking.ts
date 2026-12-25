/**
 * Deep Linking Configuration
 * @description React Navigation deep linking configuration for Solace AI Mobile.
 *
 * URL Scheme: solace://
 *
 * Sprint 4 (prototype v4.2 · 2026-04-26): trimmed to the survivor route set
 * after Demolition Pass 2. Sprints 6-9 will re-add deep links for the new
 * prototype-aligned screens (DailyCheckIn, JournalComposer, MeditationPlayer,
 * Paywall, NotificationsInbox, Search, Crisis, etc.).
 *
 * @see https://reactnavigation.org/docs/deep-linking/
 */

import * as Linking from "expo-linking";
import { getStateFromPath, type LinkingOptions } from "@react-navigation/native";
import type { RootStackParamList } from "../../shared/types/navigation";

/** React Navigation's types stop short of `initialRouteName` this deep down. */
const startingAt = (initialRouteName: string): object => ({ initialRouteName });

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [
    "solace://",
    // The web app, for the links in its emails. See `app.config.js`.
    ...(process.env.EXPO_PUBLIC_SOLACE_WEB_URL ? [process.env.EXPO_PUBLIC_SOLACE_WEB_URL] : []),
  ],

  config: {
    // Opening a link straight to a dialog or an inner screen still leaves
    // something underneath to go back to.
    initialRouteName: "MainFlow",
    screens: {
      AuthFlow: {
        path: "auth",
        screens: {
          Splash: "",
          LoadingProgress: "loading",
          QuoteSplash: "quote",
          WelcomeIntro: "welcome",
          SignIn: "signin",
          SignUp: "signup",
          ForgotPassword: "forgot-password",
        },
      },

      OnboardingFlow: {
        path: "onboarding",
        screens: {
          Name: "name",
          ProfileEmergencyContact: "emergency-contact",
          AssessmentIntro: "assessment",
          AssessmentQuestion: "assessment/q/:currentStep",
          AssessmentResults: "assessment/results",
          GoalsPicker: "goals",
          ThemePicker: "theme",
          OnboardingCarousel: "tour",
        },
      },

      MainFlow: {
        path: "",
        screens: {
          DashboardTab: {
            path: "home",
            screens: {
              HomeDashboard: "",
            },
          },

          MoodTab: {
            path: "mood",
            ...startingAt("MoodDashboard"),
            screens: {
              MoodDashboard: "",
              MoodSelector: "log",
              MoodCalendar: "calendar",
              MoodDay: "day/:date",
              MoodInsights: "insights",
            },
          },

          ChatTab: {
            path: "chat",
            ...startingAt("ChatsList"),
            screens: {
              ChatsList: "",
              ActiveChat: ":conversationId",
              SessionSummary: ":conversationId/finish",
              ThoughtRecords: "thoughts",
              CbtThoughtRecord: "cbt",
            },
          },

          JournalTab: {
            path: "journal",
            ...startingAt("JournalList"),
            screens: {
              JournalList: "",
              CreateJournalEntry: "new",
              EditJournalEntry: "edit/:entryId",
              JournalEntryDetail: ":entryId",
            },
          },

          ProfileTab: {
            path: "profile",
            ...startingAt("ProfileDashboard"),
            screens: {
              ProfileDashboard: "",
              AccountSettings: "account",
              Appearance: "appearance",
              ChangePassword: "password",
              Agreements: "agreements",
              Goals: "goals",
              AppLock: "lock",
              Licenses: "licenses",
            },
          },
        },
      },

      // Matched last, whatever its place in this list.
      NotFound: "*",

      ConsentFlow: "agree",
      ConsentModal: "agree-again",

      // The paths are fixed by the backend's emails.
      AccountLinkModal: {
        screens: {
          VerifyEmail: { exact: true, path: "verify-email" },
          ResetPassword: { exact: true, path: "reset-password" },
        },
      },

      CheckModal: {
        path: "check",
        initialRouteName: "AssessmentIntro",
        screens: {
          AssessmentIntro: "",
          AssessmentQuestion: "q/:currentStep",
          AssessmentResults: "result",
        },
      },

      SleepModal: {
        path: "sleep",
        initialRouteName: "SleepDashboard",
        screens: {
          SleepDashboard: "",
          SleepLogEntry: "log",
          SleepInsights: "insights",
        },
      },

      NotificationsModal: {
        path: "notifications",
        initialRouteName: "NotificationsInbox",
        screens: {
          NotificationsInbox: "",
          Reminders: "reminders",
        },
      },

      MindfulModal: {
        path: "mindful",
        initialRouteName: "MindfulnessLibrary",
        screens: {
          MindfulnessLibrary: "",
          MindfulPlayer: "play/:sessionId",
          BreathingExerciseActive: "breathing",
          SessionComplete: "complete",
          Soundscapes: "soundscapes",
        },
      },

      SearchModal: {
        path: "search",
        screens: {
          SearchResults: "",
        },
      },

      CrisisModal: {
        path: "crisis",
        initialRouteName: "CrisisSupport",
        screens: {
          CrisisSupport: "",
          EmergencyContact: "contact",
        },
      },
    },
  },

  /**
   * Broken `%` escapes in a link make the library behind this take
   * exponentially long to read it, so such a link is not read at all.
   */
  getStateFromPath(path, options) {
    try {
      decodeURIComponent(path);
    } catch {
      return undefined;
    }
    // The address in the email to someone who already has an account.
    const known = path.replace(/^\/?login(?=$|[/?#])/, "/auth/signin");
    return getStateFromPath(known, options);
  },

  async getInitialURL(): Promise<string | null> {
    return await Linking.getInitialURL();
  },

  subscribe(listener: (url: string) => void): () => void {
    const subscription = Linking.addEventListener("url", ({ url }) => listener(url));
    return () => subscription.remove();
  },
};

/**
 * Screen → path mapping. Used by `generateDeepLink()` for share / push
 * payloads. Trimmed in Sprint 4 to the survivor set.
 */
const screenPaths: Record<string, string> = {
  // Auth screens
  Splash: "auth",
  LoadingProgress: "auth/loading",
  QuoteSplash: "auth/quote",
  WelcomeIntro: "auth/welcome",
  SignIn: "auth/signin",
  SignUp: "auth/signup",
  ForgotPassword: "auth/forgot-password",

  // Onboarding screens
  ProfileEmergencyContact: "onboarding/emergency-contact",
  AssessmentIntro: "onboarding/assessment",
  AssessmentQuestion: "onboarding/assessment/q/:currentStep",
  AssessmentResults: "onboarding/assessment/results",
  GoalsPicker: "onboarding/goals",
  ThemePicker: "onboarding/theme",
  OnboardingCarousel: "onboarding/tour",

  // Dashboard
  HomeDashboard: "home",

  // Mood
  MoodDashboard: "mood",
  MoodSelector: "mood/log",
  MoodCalendar: "mood/calendar",
  MoodInsights: "mood/insights",

  // Chat
  ChatsList: "chat",
  ActiveChat: "chat/:conversationId",

  // Journal
  JournalList: "journal",
  CreateJournalEntry: "journal/new",
  EditJournalEntry: "journal/edit/:entryId",
  JournalEntryDetail: "journal/:entryId",

  // Profile
  ProfileDashboard: "profile",
  AccountSettings: "profile/account",

  // NOTE: Sprint 3 removed community/* and resources/*. Sprint 4 removed
  // the over-fragmented assessment/chat/journal/sleep/profile sub-pages.
  // Sprints 6-9 will re-add deep links for new prototype-aligned screens.
};

/**
 * Generate deep link URL for a screen.
 *
 * @example
 * generateDeepLink("ActiveChat", { conversationId: "123" })
 * // → "solace://chat/123"
 */
export function generateDeepLink(screen: string, params?: Record<string, string>): string {
  const baseUrl = "solace://";
  const pathTemplate = screenPaths[screen];

  if (!pathTemplate) {
    return `${baseUrl}${screen.toLowerCase()}`;
  }

  let path = pathTemplate;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      path = path.replace(`:${key}`, value);
    });
  }

  return `${baseUrl}${path}`;
}

/**
 * Parse deep link URL to navigation state. React Navigation handles this
 * automatically via the `config` block above.
 */
export function parseDeepLink(_url: string): unknown {
  return null;
}
