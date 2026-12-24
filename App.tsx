/**
 * App Entry Point
 * @description Main application entry point for Solace AI Mobile
 * @module App
 */

// Before anything else: it has to hear of the Back button before the navigator.
import "./src/shared/platform/leavingPage";
import React from "react";
import { AppRegistry, Platform, SafeAreaView, StatusBar, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer } from "@react-navigation/native";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
// Each weight from its own folder: from the top of the package, every weight
// there is would be put into the web app and the phone apps.
import { Fraunces_300Light } from "@expo-google-fonts/fraunces/300Light";
import { Fraunces_400Regular } from "@expo-google-fonts/fraunces/400Regular";
import { Fraunces_400Regular_Italic } from "@expo-google-fonts/fraunces/400Regular_Italic";
import { Fraunces_500Medium } from "@expo-google-fonts/fraunces/500Medium";
import { Fraunces_600SemiBold } from "@expo-google-fonts/fraunces/600SemiBold";
import { Fraunces_700Bold } from "@expo-google-fonts/fraunces/700Bold";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { FiraCode_400Regular } from "@expo-google-fonts/fira-code/400Regular";
import { FiraCode_500Medium } from "@expo-google-fonts/fira-code/500Medium";
import { FiraCode_700Bold } from "@expo-google-fonts/fira-code/700Bold";

import RootNavigatorContainer from "./src/app/navigation/RootNavigator";
import { AppNotices } from "./src/app/AppNotices";
import { LockProvider } from "./src/app/LockProvider";
import { CrashBoundary } from "./src/app/CrashScreen";
import { AuthProvider, useAuth } from "./src/app/AuthContext";
import { RepositoryProvider } from "./src/app/providers/RepositoryProvider";
import { ThemeProvider } from "./src/shared/theme/useTheme";
import { linking } from "./src/app/navigation/linking";
import { documentTitle } from "./src/app/navigation/documentTitle";
import { palette } from "./src/shared/theme";
import { startAtHeading } from "./src/shared/platform/newPage";
import { forgetHandedOver } from "./src/shared/platform/handOverFile";
import { startErrorReports } from "./src/shared/services/errorReports";
import { logSilentFailure } from "./src/shared/utils/logSilentFailure";

startErrorReports();
forgetHandedOver();

// Keep the splash visible until fonts resolve so headlines never flash in the
// system fallback face.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Fine if it fails — splash will just auto-hide normally.
});

/**
 * Gives each account its own on-device database, so a shared browser or phone
 * never shows one person another's journal.
 */
function AccountRepositories({ children }: { children: React.ReactNode }): React.ReactElement {
  const { mode, user, sessionExpired } = useAuth();
  const lastUserId = React.useRef<string | undefined>(undefined);
  if (user) lastUserId.current = user.id;
  // When a session merely expires, the same person is most likely still here,
  // and may be on the crisis screen looking at their emergency contact.
  const userId = user?.id ?? (sessionExpired ? lastUserId.current : undefined);
  // The demo has one diary per device. With accounts, nobody signed in means no
  // diary: one shared by all visitors would show each what the last one wrote.
  const signedOut = mode === "demo" ? undefined : null;
  return (
    <RepositoryProvider databaseName={userId ? `solace_${userId}.db` : signedOut}>
      {children}
    </RepositoryProvider>
  );
}

/** After this the system's own font has to do, until ours arrive. */
const FONT_PATIENCE_MS = 1500;

/**
 * App Component
 * @description Root application component
 * @returns {React.ReactElement} App component
 */
function App(): React.ReactElement | null {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_300Light,
    Fraunces_400Regular,
    Fraunces_400Regular_Italic,
    Fraunces_500Medium,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    FiraCode_400Regular,
    FiraCode_500Medium,
    FiraCode_700Bold,
  });

  // On a slow connection the fonts take longer than the app itself. Someone
  // looking for help should not be looking at an empty page meanwhile.
  const [hasWaited, setHasWaited] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setHasWaited(true), FONT_PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    if (fontsLoaded || fontError || hasWaited) {
      SplashScreen.hideAsync().catch(() => {
        // Splash already hidden / not applicable — ignore.
      });
      // What `public/index.html` shows until now.
      if (Platform.OS === "web") document.getElementById("start")?.remove();
    }
  }, [fontsLoaded, fontError, hasWaited]);

  if (!fontsLoaded && !fontError && !hasWaited) return null;

  return (
    <CrashBoundary>
      <AuthProvider>
        <AccountRepositories>
          <ThemeProvider>
            <SafeAreaProvider>
            <SafeAreaView style={styles.container}>
              <StatusBar barStyle="light-content" backgroundColor={palette.midnight[950]} />
              <AppNotices />
              <LockProvider>
              <NavigationContainer
                linking={linking}
                onStateChange={startAtHeading}
                documentTitle={{ formatter: (_options, route) => documentTitle(route?.name) }}
              >
                <RootNavigatorContainer />
              </NavigationContainer>
              </LockProvider>
            </SafeAreaView>
            </SafeAreaProvider>
          </ThemeProvider>
        </AccountRepositories>
      </AuthProvider>
    </CrashBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: palette.midnight[950],
    flex: 1,
  },
});

export default App;

AppRegistry.registerComponent("main", () => App);

if (Platform.OS === "web") {
  // Shown when moving with the keyboard, not on mouse clicks.
  const focusRing = document.createElement("style");
  focusRing.textContent = `
    :focus-visible { outline: 2px solid ${palette.aurora[300]}; outline-offset: 2px; }
    /* Focused for the reader's sake, not to be pressed. */
    h1:focus, h2:focus, [role=heading]:focus { outline: none; }
    /* High-contrast modes drop backgrounds, and with them most of a button. */
    @media (forced-colors: active) {
      button, [role=button], [role=radio], [role=tab] {
        outline: 1px solid ButtonText; outline-offset: -1px;
      }
      [aria-checked=true], [aria-selected=true], [aria-pressed=true], [aria-current=page] {
        outline: 3px solid Highlight;
      }
      :focus-visible { outline: 3px dashed Highlight; outline-offset: 2px; }
    }
    html, body { background: ${palette.midnight[950]}; }
  `;
  document.head.append(focusRing);
  // React Native for the web lets the space bar press buttons only.
  document.addEventListener("keydown", (event) => {
    if (event.key !== " " || event.defaultPrevented) return;
    const choice = (event.target as Element).closest<HTMLElement>(
      "[role=radio], [role=checkbox], [role=switch], [role=tab]",
    );
    if (!choice || choice.matches("input, button")) return;
    // Otherwise the page scrolls.
    event.preventDefault();
    choice.click();
  });
  const rootTag = document.getElementById("root");
  if (rootTag) {
    AppRegistry.runApplication("main", { rootTag });
  }
  // Only in the built app: in development it would serve yesterday's code.
  if (!__DEV__ && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch((error: unknown) =>
      logSilentFailure("serviceWorker.register", error),
    );
  }
}
