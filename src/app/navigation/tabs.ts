import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

/** One word each, and the name of a filled icon that also exists as an outline. */
export const TABS: Readonly<Record<string, { readonly label: string; readonly icon: string }>> = {
  DashboardTab: { icon: "home", label: "Home" },
  MoodTab: { icon: "heart", label: "Mood" },
  ChatTab: { icon: "chatbubbles", label: "Chat" },
  JournalTab: { icon: "book", label: "Journal" },
  ProfileTab: { icon: "person", label: "Profile" },
};

export function pressTab(
  navigation: BottomTabBarProps["navigation"],
  route: { readonly key: string; readonly name: string },
  isCurrent: boolean,
): void {
  const event = navigation.emit({ canPreventDefault: true, target: route.key, type: "tabPress" });
  // Pressing the current tab goes to its first screen: the stack inside does
  // that itself when it hears `tabPress`.
  if (!isCurrent && !event.defaultPrevented) navigation.navigate(route.name);
}
