/**
 * Jest Setup for Solace AI Mobile Testing
 * Compatible with Expo SDK 54, React Native 0.81, Reanimated v4
 */

// Mock AsyncStorage — used by ThemeProvider persistence and AuthContext.
// Uses the official in-memory mock shipped by the library.
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// The real SQLite, in memory.
jest.mock("expo-sqlite", () => {
  const { openDatabaseAsync } = require("./src/test/expoSqliteMock");
  return { openDatabaseAsync: jest.fn(openDatabaseAsync) };
});
beforeEach(() => require("./src/test/expoSqliteMock").forgetAll());

// Mock react-native-worklets (required by Reanimated v4)
jest.mock("react-native-worklets", () => ({
  createWorklet: jest.fn(),
  runOnJS: jest.fn((fn) => fn),
  runOnUI: jest.fn((fn) => fn),
  useWorklet: jest.fn(),
  makeShareable: jest.fn((value) => value),
}));

// Mock react-native-reanimated (v4 - complete standalone mock)
jest.mock("react-native-reanimated", () => {
  const React = require("react");
  const { View, Text, Image, ScrollView, FlatList } = require("react-native");

  return {
    __esModule: true,
    default: {
      View,
      Text,
      Image,
      ScrollView,
      FlatList,
      createAnimatedComponent: (component) => component,
      addWhitelistedNativeProps: jest.fn(),
      addWhitelistedUIProps: jest.fn(),
      call: jest.fn(),
      Value: jest.fn(),
      event: jest.fn(),
      Clock: jest.fn(),
      SpringUtils: { makeDefaultConfig: jest.fn() },
    },
    useSharedValue: jest.fn((init) => ({ value: init })),
    useAnimatedStyle: jest.fn((fn) => (typeof fn === "function" ? fn() : {})),
    useDerivedValue: jest.fn((fn) => ({ value: typeof fn === "function" ? fn() : fn })),
    useAnimatedProps: jest.fn((fn) => (typeof fn === "function" ? fn() : {})),
    useAnimatedRef: jest.fn(() => ({ current: null })),
    useAnimatedScrollHandler: jest.fn(() => jest.fn()),
    useAnimatedGestureHandler: jest.fn(() => jest.fn()),
    withTiming: jest.fn((toValue) => toValue),
    withSpring: jest.fn((toValue) => toValue),
    withDelay: jest.fn((_, animation) => animation),
    withSequence: jest.fn((...animations) => animations[animations.length - 1]),
    withRepeat: jest.fn((animation) => animation),
    withDecay: jest.fn((config) => 0),
    cancelAnimation: jest.fn(),
    interpolate: jest.fn((value) => value),
    Extrapolation: { CLAMP: "clamp", EXTEND: "extend", IDENTITY: "identity" },
    Easing: {
      linear: jest.fn((x) => x),
      ease: jest.fn((x) => x),
      quad: jest.fn((x) => x),
      cubic: jest.fn((x) => x),
      poly: jest.fn(() => jest.fn((x) => x)),
      sin: jest.fn((x) => x),
      circle: jest.fn((x) => x),
      exp: jest.fn((x) => x),
      elastic: jest.fn(() => jest.fn((x) => x)),
      back: jest.fn(() => jest.fn((x) => x)),
      bounce: jest.fn((x) => x),
      bezier: jest.fn(() => jest.fn((x) => x)),
      bezierFn: jest.fn(() => jest.fn((x) => x)),
      steps: jest.fn(() => jest.fn((x) => x)),
      in: jest.fn((easing) => easing),
      out: jest.fn((easing) => easing),
      inOut: jest.fn((easing) => easing),
    },
    FadeIn: { duration: jest.fn().mockReturnThis(), delay: jest.fn().mockReturnThis(), build: jest.fn() },
    FadeOut: { duration: jest.fn().mockReturnThis(), delay: jest.fn().mockReturnThis(), build: jest.fn() },
    FadeInDown: { duration: jest.fn().mockReturnThis(), delay: jest.fn().mockReturnThis(), build: jest.fn() },
    FadeInUp: { duration: jest.fn().mockReturnThis(), delay: jest.fn().mockReturnThis(), build: jest.fn() },
    SlideInRight: { duration: jest.fn().mockReturnThis(), build: jest.fn() },
    SlideOutLeft: { duration: jest.fn().mockReturnThis(), build: jest.fn() },
    SlideInLeft: { duration: jest.fn().mockReturnThis(), build: jest.fn() },
    SlideOutRight: { duration: jest.fn().mockReturnThis(), build: jest.fn() },
    Layout: { duration: jest.fn().mockReturnThis(), build: jest.fn() },
    LinearTransition: { duration: jest.fn().mockReturnThis(), build: jest.fn() },
    runOnJS: jest.fn((fn) => fn),
    runOnUI: jest.fn((fn) => fn),
    createAnimatedComponent: jest.fn((component) => component),
    useReducedMotion: jest.fn(() => false),
    measure: jest.fn(() => ({ x: 0, y: 0, width: 0, height: 0, pageX: 0, pageY: 0 })),
    scrollTo: jest.fn(),
    setGestureState: jest.fn(),
    enableLayoutAnimations: jest.fn(),
    makeMutable: jest.fn((init) => ({ value: init })),
    makeShareableShadowNodeWrapper: jest.fn(),
  };
});

// Mock NativeAnimatedHelper for RN 0.81+ (prevents "Native animated module is not available")
jest.mock("react-native/src/private/animated/NativeAnimatedHelper", () => ({
  API: {
    enableQueue: jest.fn(),
    disableQueue: jest.fn(),
    createAnimatedNode: jest.fn(),
    updateAnimatedNodeConfig: jest.fn(),
    getValue: jest.fn(),
    startListeningToAnimatedNodeValue: jest.fn(),
    stopListeningToAnimatedNodeValue: jest.fn(),
    connectAnimatedNodes: jest.fn(),
    disconnectAnimatedNodes: jest.fn(),
    startAnimatingNode: jest.fn(),
    stopAnimation: jest.fn(),
    setAnimatedNodeValue: jest.fn(),
    setAnimatedNodeOffset: jest.fn(),
    flattenAnimatedNodeOffset: jest.fn(),
    extractAnimatedNodeOffset: jest.fn(),
    connectAnimatedNodeToView: jest.fn(),
    disconnectAnimatedNodeFromView: jest.fn(),
    restoreDefaultValues: jest.fn(),
    dropAnimatedNode: jest.fn(),
    addAnimatedEventToView: jest.fn(),
    removeAnimatedEventFromView: jest.fn(),
    flushQueue: jest.fn(),
  },
  addListener: jest.fn(),
  removeListeners: jest.fn(),
  shouldUseNativeDriver: jest.fn(() => false),
  generateNewNodeTag: jest.fn(() => 1),
  generateNewAnimationId: jest.fn(() => 1),
  assertNativeAnimatedModule: jest.fn(),
  transformDataType: jest.fn((value) => value),
  default: {
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  },
}));

// Mock useColorScheme hook for consistent test behavior
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  default: jest.fn(() => "dark"),
}));

// Mock Linking module (fixes CrisisModal tests + URL-opening tests)
// react-native accesses Linking via .default, so we need both the module
// exports and a .default property pointing to the same object
jest.mock("react-native/Libraries/Linking/Linking", () => {
  const linking = {
    openURL: jest.fn(() => Promise.resolve()),
    canOpenURL: jest.fn(() => Promise.resolve(true)),
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    removeEventListener: jest.fn(),
    getInitialURL: jest.fn(() => Promise.resolve(null)),
  };
  return { __esModule: true, default: linking, ...linking };
});

// Mock Keyboard module (fixes bottom-tabs navigation tests)
// react-native accesses Keyboard via .default
jest.mock("react-native/Libraries/Components/Keyboard/Keyboard", () => {
  const keyboard = {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeListener: jest.fn(),
    dismiss: jest.fn(),
    isVisible: jest.fn(() => false),
    metrics: jest.fn(() => undefined),
  };
  return { __esModule: true, default: keyboard, ...keyboard };
});

// Keep a stable reference to the real Date constructor
const __RealDate = Date;

function __ensureDateNow() {
  try {
    if (typeof Date.now !== "function") {
      Object.defineProperty(Date, "now", {
        configurable: true,
        writable: true,
        value: () => new __RealDate().getTime(),
      });
    }
  } catch {
    Date.now = () => new __RealDate().getTime();
  }
}

__ensureDateNow();

// Network access — fail fast, never permissive.
//
// Phase 0 (2026-07-27): this used to resolve EVERY request with
// `{ok: true, json: () => ({})}`. A blanket-success mock means a test can
// pass while the code under test fires an unintended request, or fires the
// wrong one — the exact failure mode `docs/.../migration.md` Task 7.3 flagged
// when it asked for MSW.
//
// MSW is not installed yet, deliberately: there are currently ZERO `fetch`
// call sites in production code (Supabase is still a stub, chat is local), so
// an interceptor would have nothing to intercept. Throwing gives the same
// guarantee — tests must opt in to network behaviour — with no dependency.
//
// When Supabase lands (Phase 4), swap this for an MSW server with
// `onUnhandledRequest: "error"`; any test relying on implicit network will
// already be failing loudly here rather than passing silently.
global.fetch = jest.fn((input) => {
  const url = typeof input === "string" ? input : (input && input.url) || "unknown";
  return Promise.reject(
    new Error(
      `Unexpected network request to "${url}" in a test. ` +
        "Stub it explicitly in the test (jest.spyOn(global, 'fetch')) " +
        "rather than relying on a global success mock.",
    ),
  );
});

// Mock TurboModuleRegistry for React Native 0.76+ compatibility
jest.mock("react-native/Libraries/TurboModule/TurboModuleRegistry", () => ({
  getEnforcing: jest.fn((name) => {
    if (name === "SettingsManager") {
      return {
        settings: {},
        setSettings: jest.fn(),
        getSettings: jest.fn(() => ({})),
      };
    }
    if (name === "DeviceInfo") {
      return {
        getConstants: jest.fn(() => ({
          Dimensions: {
            window: { width: 375, height: 667, scale: 2, fontScale: 1 },
            screen: { width: 375, height: 667, scale: 2, fontScale: 1 },
          },
        })),
      };
    }
    if (name === "PlatformConstants") {
      return {
        getConstants: jest.fn(() => ({
          forceTouchAvailable: false,
          interfaceIdiom: "phone",
          osVersion: "14.0",
          systemName: "iOS",
        })),
      };
    }
    return null;
  }),
  get: jest.fn(() => null),
}));

// NativeDeviceInfo is handled by TurboModuleRegistry mock above (RN 0.81+ compatible)

// Mock NativeSettingsManager
jest.mock("react-native/Libraries/Settings/NativeSettingsManager", () => ({
  getConstants: jest.fn(() => ({
    settings: {},
  })),
}));

// Mock NativeEventEmitter
jest.mock("react-native/Libraries/EventEmitter/NativeEventEmitter", () => {
  function MockNativeEventEmitter() {
    this.listeners = {};
    this.addListener = jest.fn();
    this.removeListener = jest.fn();
    this.removeAllListeners = jest.fn();
    this.emit = jest.fn();
  }
  return MockNativeEventEmitter;
});

// NOTE (Phase 0, 2026-07-27): the former `jest.mock("./src/shared/theme")`
// block was DELETED here. It served the pre-cosmic brown palette
// (background #1C1410, text #FFFFFF, interactive #C4A574) to 41 files /
// 381 `colors.*` references, so the whole atom/molecule layer was tested
// against values removed in Sprint 12. Tests now resolve the real cosmic
// tokens. Standing rule: assert theme TOKENS (palette.midnight[950]),
// never raw hex — that keeps contrast retunes zero-churn.

// Mock AuthContext (provides auth state to components)
jest.mock("./src/app/AuthContext", () => ({
  useAuth: jest.fn(() => ({
    isAuthenticated: false,
    hasCompletedOnboarding: false,
    isLoading: false,
    isCheckingConsent: false,
    mode: "demo",
    user: null,
    sessionExpired: false,
    hasFreshPassword: false,
    sessionNotice: null,
    signUpName: null,
    hasConsented: true,
    signUp: jest.fn(() => Promise.resolve({ status: "signedIn" })),
    acceptConsents: jest.fn(() => Promise.resolve({ ok: true })),
    changePassword: jest.fn(() => Promise.resolve({ ok: true })),
    updateDisplayName: jest.fn(() => Promise.resolve({ ok: true })),
    deleteAccount: jest.fn(() => Promise.resolve({ ok: true })),
    signIn: jest.fn(() => Promise.resolve({ ok: true })),
    signOut: jest.fn(),
    completeOnboarding: jest.fn(),
  })),
  AuthProvider: ({ children }) => children,
}));

// Mock ThemeProvider from useTheme (wraps app with theme context)
jest.mock("./src/shared/theme/useTheme", () => {
  const actual = jest.requireActual("./src/shared/theme/useTheme");
  return {
    ...actual,
    ThemeProvider: ({ children }) => children,
  };
});

// Mock @react-navigation/native (provides navigation to components using useNavigation)
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useNavigation: jest.fn(() => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    dispatch: jest.fn(),
    reset: jest.fn(),
    setOptions: jest.fn(),
  })),
  useRoute: jest.fn(() => ({
    params: {},
  })),
}));

// Mock react-native-safe-area-context (provides safe area insets for ScreenContainer)
jest.mock("react-native-safe-area-context", () => {
  const React = require("react");
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 0, height: 0 };
  const SafeAreaInsetsContext = React.createContext(insets);
  const SafeAreaFrameContext = React.createContext(frame);
  return {
    useSafeAreaInsets: jest.fn(() => insets),
    useSafeAreaFrame: jest.fn(() => frame),
    SafeAreaProvider: ({ children }) => children,
    SafeAreaView: ({ children, ...props }) =>
      React.createElement(require("react-native").View, props, children),
    SafeAreaInsetsContext,
    SafeAreaFrameContext,
    initialWindowMetrics: {
      frame,
      insets,
    },
  };
});

// Mock expo-linking (deep link handling)
jest.mock("expo-linking", () => ({
  getInitialURL: jest.fn(() => Promise.resolve(null)),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  createURL: jest.fn((path) => `solace://${path}`),
}));

// Mock lazy-loaded navigation stack modules (prevents dynamic import() issues in tests)
// NOTE (Phase 0, 2026-07-27): the five global `stacks/*` mocks that used to
// live here were REMOVED. They stubbed every feature stack to `() => null`
// app-wide, which made the stack adapters — where all data-flow logic lives
// (repository reads/writes, entity↔screen mapping, crisis wiring) — invisible
// to the entire suite. `RootNavigator.test.tsx` mocks `MainTabNavigator`
// locally, so it never reached the stacks anyway. Any test that genuinely
// needs a stack stubbed should mock it locally, in that file.

// expo-audio and expo-speech load native modules on import.
jest.mock("expo-audio", () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlayer: jest.fn(() => ({ loop: false, play: jest.fn(), remove: jest.fn() })),
}));
jest.mock("expo-speech", () => ({
  getAvailableVoicesAsync: jest.fn(async () => []),
  speak: jest.fn(),
  stop: jest.fn(async () => undefined),
}));
jest.mock("expo-file-system", () => ({
  Directory: function Directory() {
    this.exists = false;
  },
  File: function File() {},
  Paths: {},
}));
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn(async () => undefined) }));
jest.mock("expo-speech-recognition", () => ({
  ExpoSpeechRecognitionModule: { supportsOnDeviceRecognition: jest.fn(() => false) },
}));

// Reminders: tests that care mock `shared/reminders/deliver` instead.
jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DAILY: "daily" },
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(() =>
    Promise.resolve({ canAskAgain: true, granted: false }),
  ),
  requestPermissionsAsync: jest.fn(() =>
    Promise.resolve({ canAskAgain: true, granted: true }),
  ),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve("id")),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  setNotificationHandler: jest.fn(),
}));

// The stub that comes with jest-expo answers "" to every hash.
jest.mock("expo-crypto", () => {
  const crypto = require("crypto");
  return {
    CryptoDigestAlgorithm: { SHA256: "SHA-256" },
    digestStringAsync: async (_algorithm, text) =>
      crypto.createHash("sha256").update(text).digest("hex"),
    getRandomBytesAsync: async (count) => new Uint8Array(crypto.randomBytes(count)),
    randomUUID: () => crypto.randomUUID(),
  };
});

// Names count up with every drawing, so a snapshot would change with whatever
// was rendered before it.
jest.mock("./src/shared/components/primitives/useSvgId", () => ({
  useSvgId: (name) => name,
}));

// There is no app around the tests to ask for its version.
jest.mock("expo-constants", () => {
  const actual = jest.requireActual("expo-constants");
  const { version } = require("./app.json").expo;
  return { ...actual, __esModule: true, default: { ...actual.default, expoConfig: { version } } };
});
