/** Browser tab titles. */
const TITLES: Record<string, string> = {
  AccountSettings: "Account",
  ActiveChat: "Conversation",
  Appearance: "Appearance",
  BreathingExerciseActive: "Breathing",
  CbtThoughtRecord: "Thought record",
  ChatsList: "Conversations",
  CreateJournalEntry: "New journal entry",
  CrisisSupport: "Crisis support",
  CrisisSupportAlert: "Crisis support",
  EditJournalEntry: "Edit journal entry",
  EmergencyContact: "Emergency contact",
  ForgotPassword: "Forgot password",
  HomeDashboard: "Home",
  JournalEntryDetail: "Journal entry",
  JournalList: "Journal",
  MindfulPlayer: "Practice",
  MindfulnessLibrary: "Mindfulness",
  MoodCalendar: "Mood calendar",
  MoodDashboard: "Mood",
  MoodInsights: "Mood insights",
  MoodSelector: "Check-in",
  NotificationSettings: "Reminders",
  NotificationsInbox: "Notifications",
  ProfileDashboard: "Profile",
  ProfileNotificationSettings: "Reminders",
  SearchResults: "Search",
  SessionComplete: "Practice complete",
  SessionSummary: "Session summary",
  SignIn: "Sign in",
  SleepDashboard: "Sleep",
  SleepInsights: "Sleep insights",
  SleepLogEntry: "Log sleep",
  Soundscapes: "Sounds",
  ThoughtRecords: "Thought records",
  VoiceSession: "Voice session",
};

/** Never includes what someone wrote: tab titles end up in browser history. */
export function documentTitle(routeName?: string): string {
  const title = routeName ? TITLES[routeName] : undefined;
  return title ? `${title} · Solace` : "Solace";
}
