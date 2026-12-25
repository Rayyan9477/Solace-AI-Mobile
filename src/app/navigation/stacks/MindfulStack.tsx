/** Mindfulness: guided practices, breathing and sounds. */
import React from "react";
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from "@react-navigation/native-stack";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import {
  breathAt,
  BREATHING_PATTERNS,
  findPattern,
  patternSeconds,
  usePracticeClock,
  type BreathingPattern,
} from "../../../features/mindful/practice";
import { BreathingExerciseActiveScreen } from "../../../features/mindful/screens/BreathingExerciseActiveScreen";
import { MindfulPlayerScreen } from "../../../features/mindful/screens/MindfulPlayerScreen";
import {
  DEFAULT_SESSIONS,
  MindfulnessLibraryScreen,
} from "../../../features/mindful/screens/MindfulnessLibraryScreen";
import { SessionCompleteScreen } from "../../../features/mindful/screens/SessionCompleteScreen";
import { SoundscapesScreen } from "../../../features/mindful/screens/SoundscapesScreen";
import { AppIcon } from "../../../shared/components/atoms/display/AppIcon";
import { Modal } from "../../../shared/components/molecules/overlays/Modal";
import { ScreenSkeleton } from "../ScreenSkeleton";
import { findPractice, PRACTICE_CATALOG } from "../../../shared/content/catalog";
import { guidanceFor, lineAt } from "../../../shared/content/guidance";
import type { MindfulSessionType } from "../../../shared/data/types";
import { speak } from "../../../shared/speech/speak";
import { useTheme } from "../../../shared/theme/useTheme";
import type {
  MindfulStackParamList,
  RootStackParamList,
} from "../../../shared/types/navigation";
import type { NavigationProp } from "@react-navigation/native";
import { countStreak } from "../../../shared/utils/dates";
import { logSilentFailure } from "../../../shared/utils/logSilentFailure";
import { useRepositories } from "../../providers/RepositoryProvider";
import { closeFlow } from "../closeFlow";
import { MissingPage } from "../MissingPage";
import { practiceRoute } from "../practiceRoute";
import { wasHelpOpened } from "../../recentCrisis";
import { useStoredData } from "../useStoredData";
import { a11yState } from "@/shared/utils/a11y";
import { shape } from "@/shared/theme/shape";

type Props<Route extends keyof MindfulStackParamList> = NativeStackScreenProps<
  MindfulStackParamList,
  Route
>;

const Stack = createNativeStackNavigator<MindfulStackParamList>();

/** Anything shorter was a look around, not a practice. */
const MIN_RECORDED_SECONDS = 30;
const SKIP_SECONDS = 15;

/** Practices under each heading of the library. */
const CATEGORIES: Readonly<Record<string, readonly string[]>> = {
  anxiety: ["breath-478", "quick-reset", "body-scan"],
  "body-scan": ["body-scan", "wind-down"],
  focus: ["noting", "quick-reset"],
  "loving-kindness": ["loving-kindness"],
  quick: ["quick-reset", "breath-478"],
  sleep: ["wind-down", "breath-478", "body-scan"],
};

const SOUND_FILES: Readonly<Record<string, number>> = {
  bowl: require("../../../../assets/sounds/bowl.wav"),
  fire: require("../../../../assets/sounds/fire.wav"),
  forest: require("../../../../assets/sounds/forest.wav"),
  ocean: require("../../../../assets/sounds/ocean.wav"),
  rain: require("../../../../assets/sounds/rain.wav"),
  "white-noise": require("../../../../assets/sounds/white-noise.wav"),
};

type PracticeRecord = "saved" | "tooShort" | "failed";

/** Saves time practised. Losing it never gets in the way of the practice. */
function useRecordPractice(): (type: MindfulSessionType, seconds: number) => Promise<PracticeRecord> {
  const { mindful } = useRepositories();
  return React.useCallback(
    async (type, seconds) => {
      if (seconds < MIN_RECORDED_SECONDS) return "tooShort";
      try {
        await mindful.create({ durationMs: Math.round(seconds * 1000), type });
        return "saved";
      } catch (error) {
        logSilentFailure("mindful.create", error, { type });
        return "failed";
      }
    },
    [mindful],
  );
}

/** Leaving early counts as well, by whichever way. */
function useRecordOnLeaving(type: MindfulSessionType, practised: () => number): () => void {
  const record = useRecordPractice();
  const isRecorded = React.useRef(false);
  const latest = React.useRef({ practised, record, type });
  latest.current = { practised, record, type };
  React.useEffect(
    () => () => {
      if (isRecorded.current) return;
      void latest.current.record(latest.current.type, latest.current.practised());
    },
    [],
  );
  return React.useCallback(() => {
    isRecorded.current = true;
  }, []);
}

function MindfulnessLibraryRoute({
  navigation,
}: Props<"MindfulnessLibrary">): React.ReactElement {
  const [category, setCategory] = React.useState("for-you");
  const ids = CATEGORIES[category];
  const root = navigation.getParent<NavigationProp<RootStackParamList>>();
  const open = (id: string): void => {
    const { screen, params } = practiceRoute(id) as {
      screen: "MindfulPlayer";
      params: { sessionId: string };
    };
    navigation.navigate(screen, params);
  };

  return (
    <MindfulnessLibraryScreen
      selectedCategory={category}
      sessions={
        ids ? DEFAULT_SESSIONS.filter(({ id }) => ids.includes(id)) : DEFAULT_SESSIONS
      }
      onClose={() => closeFlow(navigation)}
      onSounds={() => navigation.navigate("Soundscapes")}
      onSearch={() =>
        root?.navigate("SearchModal", { screen: "SearchResults" }, { pop: true })
      }
      onCategoryChange={setCategory}
      onSelectSession={open}
      onFeatured={() => open("monday-reset")}
    />
  );
}

function MindfulPlayerRoute({
  navigation,
  route,
}: Props<"MindfulPlayer">): React.ReactElement {
  const { sessionId } = route.params ?? {};
  const practice = findPractice(sessionId ?? "");
  const length = (practice?.durationMinutes ?? 0) * 60;
  const title = practice?.title ?? "Session";
  const record = useRecordPractice();
  const [isReadAloud, setIsReadAloud] = React.useState(false);

  const clock = usePracticeClock(length, () => {
    const seconds = clock.practised();
    hasRecorded();
    void record("meditation", seconds).then((result) =>
      // Skipped to the end: there is nothing to congratulate anyone on.
      result === "tooShort"
        ? navigation.goBack()
        : navigation.replace("SessionComplete", {
            isSaved: result === "saved",
            sessionMinutes: Math.max(1, Math.round(seconds / 60)),
            sessionTitle: title,
          }),
    );
  });

  const hasRecorded = useRecordOnLeaving("meditation", clock.practised);

  const lines = guidanceFor(sessionId ?? "");
  const line = lineAt(lines, clock.elapsed, length);
  const words = lines[line];

  React.useEffect(() => {
    if (!isReadAloud || !clock.isRunning || !words) return undefined;
    return speak(words, { rate: 0.85 });
  }, [clock.isRunning, isReadAloud, words]);

  if (!practice) {
    return (
      <MissingPage
        what="This practice"
        text="The address may be mistyped, or the practice has been replaced."
        back="All practices"
        onBack={() => navigation.navigate("MindfulnessLibrary", undefined, { pop: true })}
        testID="practice-missing"
      />
    );
  }

  return (
    <MindfulPlayerScreen
      title={title}
      durationSeconds={length}
      positionSeconds={clock.elapsed}
      isPlaying={clock.isRunning}
      category={practice?.category}
      guidance={words}
      isReadAloud={isReadAloud}
      onReadAloudToggle={() => setIsReadAloud((on) => !on)}
      onClose={() => navigation.goBack()}
      onPlayPause={clock.toggle}
      onRewind={() => clock.skip(-SKIP_SECONDS)}
      onForward={() => clock.skip(SKIP_SECONDS)}
    />
  );
}

function BreathingExerciseActiveRoute({
  navigation,
  route,
}: Props<"BreathingExerciseActive">): React.ReactElement {
  const [patternId, setPatternId] = React.useState(route.params?.patternId);
  const [choosing, setChoosing] = React.useState(false);
  const pattern = findPattern(patternId);
  return (
    <>
      <Breathing
        // A different pattern starts from its first breath.
        key={pattern.id}
        pattern={pattern}
        isInterrupted={choosing}
        navigation={navigation}
        onSettings={() => setChoosing(true)}
      />
      <Modal visible={choosing} title="Pattern" showCloseButton onDismiss={() => setChoosing(false)}>
        <PatternChoice
          selected={pattern}
          onSelect={(id) => {
            setPatternId(id);
            setChoosing(false);
          }}
        />
      </Modal>
    </>
  );
}

function Breathing({
  pattern,
  isInterrupted,
  navigation,
  onSettings,
}: {
  pattern: BreathingPattern;
  isInterrupted: boolean;
  navigation: Props<"BreathingExerciseActive">["navigation"];
  onSettings: () => void;
}): React.ReactElement {
  const length = patternSeconds(pattern);
  const record = useRecordPractice();
  const clock = usePracticeClock(
    length,
    () => {
      hasRecorded();
      void record("breathing", clock.practised()).then((result) =>
        navigation.replace("SessionComplete", {
          isSaved: result === "saved",
          sessionMinutes: Math.max(1, Math.round(length / 60)),
          sessionTitle: pattern.title,
        }),
      );
    },
    true,
  );
  const hasRecorded = useRecordOnLeaving("breathing", clock.practised);
  const breath = breathAt(pattern, clock.elapsed);

  return (
    <BreathingExerciseActiveScreen
      title={pattern.title}
      cycleCount={pattern.cycles}
      currentCycle={breath.cycle}
      currentPhase={breath.phase}
      phaseSeconds={breath.phaseSeconds}
      secondsRemaining={breath.remaining}
      isPaused={!clock.isRunning}
      onClose={() => navigation.goBack()}
      onTogglePause={clock.toggle}
      onRestart={clock.restart}
      onSettings={() => {
        if (clock.isRunning && !isInterrupted) clock.toggle();
        onSettings();
      }}
    />
  );
}

function PatternChoice({
  selected,
  onSelect,
}: {
  selected: BreathingPattern;
  onSelect: (id: string) => void;
}): React.ReactElement {
  const { palette, typography } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.choices}>
      {BREATHING_PATTERNS.map(({ id, title, description }) => {
        const checked = id === selected.id;
        return (
          <TouchableOpacity
            key={id}
            testID={`pattern-${id}`}
            onPress={() => onSelect(id)}
            accessibilityRole="radio"
            {...a11yState({ checked }, "radio")}
            style={[
              styles.choice,
              { borderColor: checked ? palette.aurora[300] : palette.midnight[600] },
            ]}
          >
            <View style={styles.choiceText}>
              <Text style={[styles.choiceTitle, { color: palette.warm[50], fontFamily: typography.fontFamily.sansSemibold }]}>
                {title}
              </Text>
              <Text style={[styles.choiceAbout, { color: palette.warm[200], fontFamily: typography.fontFamily.sans }]}>
                {description}
              </Text>
            </View>
            {checked ? <AppIcon name="check" size={20} color={palette.aurora[300]} /> : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** An address can say anything; only our own names are shown. */
const TITLES = new Set([...PRACTICE_CATALOG, ...BREATHING_PATTERNS].map(({ title }) => title));

function SessionCompleteRoute({
  navigation,
  route,
}: Props<"SessionComplete">): React.ReactElement {
  const history = useStoredData(({ mindful }) => mindful.list());
  // Opened by its address, or again after a reload long after.
  const { isSaved, sessionMinutes, sessionTitle } = route.params ?? {};
  const isAfterPractice = Number(sessionMinutes) > 0;
  React.useEffect(() => {
    if (!isAfterPractice) navigation.replace("MindfulnessLibrary");
  }, [isAfterPractice, navigation]);
  if (!history || !isAfterPractice) return <ScreenSkeleton testID="session-complete-skeleton" />;

  const midnight = new Date().setHours(0, 0, 0, 0);
  const todayMs = history
    .filter(({ completedAt }) => completedAt >= midnight)
    .reduce((sum, { durationMs }) => sum + durationMs, 0);
  const finish = (): void => navigation.popToTop();
  return (
    <SessionCompleteScreen
      sessionMinutes={Number(sessionMinutes)}
      sessionTitle={TITLES.has(sessionTitle ?? "") ? sessionTitle! : "practice"}
      isSaved={String(isSaved) === "true"}
      totalMinutes={Math.round(todayMs / 60_000)}
      streakDays={countStreak(history.map(({ completedAt }) => completedAt))}
      sessionCount={history.length}
      isQuiet={wasHelpOpened()}
      onClose={finish}
      onBack={finish}
      onCheckIn={() =>
        navigation
          .getParent<NavigationProp<RootStackParamList>>()
          ?.navigate("MainFlow", {
            // With the overview underneath, so that saving has somewhere to go.
            params: { initial: false, params: {}, screen: "MoodSelector" },
            screen: "MoodTab",
          }, { pop: true })
      }
    />
  );
}

function SoundscapesRoute({
  navigation,
  route,
}: Props<"Soundscapes">): React.ReactElement {
  const asked = route.params?.soundId;
  const [soundId, setSoundId] = React.useState<string | null>(
    asked && asked in SOUND_FILES ? asked : null,
  );
  React.useEffect(() => {
    // Only when it was picked just now. After a reload, browsers play nothing
    // until someone presses something, and the page would say otherwise.
    if (asked) navigation.setParams({ soundId: undefined });
  }, [asked, navigation]);
  const record = useRecordPractice();
  const startedAt = React.useRef<number | null>(null);
  const [now, setNow] = React.useState(Date.now());

  React.useEffect(() => {
    // Sleep sounds have to go on with the screen off and the ringer silenced.
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true }).catch(
      (error: unknown) => logSilentFailure("setAudioModeAsync", error),
    );
  }, []);

  React.useEffect(() => {
    if (!soundId) return undefined;
    // Not `useAudioPlayer`: in browsers it leaves the old sound playing when
    // the sound changes, and when this screen closes.
    const player = createAudioPlayer(SOUND_FILES[soundId]);
    player.loop = true;
    player.play();
    startedAt.current ??= Date.now();
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      clearInterval(timer);
      player.remove();
    };
  }, [soundId]);

  const stop = React.useCallback((): void => {
    if (startedAt.current !== null) {
      void record("sound", (Date.now() - startedAt.current) / 1000);
    }
    startedAt.current = null;
  }, [record]);
  // Leaving in any way ends the sound, and the time still counts.
  React.useEffect(() => stop, [stop]);

  const playing = findPractice(soundId ?? "");
  return (
    <SoundscapesScreen
      nowPlaying={
        playing && {
          id: playing.id,
          minutes: Math.max(0, Math.floor((now - (startedAt.current ?? now)) / 60_000)),
          title: playing.title,
        }
      }
      onBack={() => navigation.goBack()}
      onSelectSound={(id) => {
        if (id === soundId) {
          stop();
          setSoundId(null);
          return;
        }
        setNow(Date.now());
        setSoundId(id);
      }}
      onTogglePlayback={() => {
        stop();
        setSoundId(null);
      }}
    />
  );
}

export function MindfulStack(): React.ReactElement {
  return (
    <Stack.Navigator
      initialRouteName="MindfulnessLibrary"
      screenOptions={{ animation: "slide_from_right", headerShown: false }}
    >
      <Stack.Screen name="MindfulnessLibrary" component={MindfulnessLibraryRoute} />
      <Stack.Screen name="MindfulPlayer" component={MindfulPlayerRoute} />
      <Stack.Screen
        name="BreathingExerciseActive"
        component={BreathingExerciseActiveRoute}
        options={{ animation: "slide_from_bottom" }}
      />
      <Stack.Screen
        name="SessionComplete"
        component={SessionCompleteRoute}
        options={{ animation: "slide_from_bottom", gestureEnabled: false }}
      />
      <Stack.Screen name="Soundscapes" component={SoundscapesRoute} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  choice: { alignItems: "center", borderRadius: shape.field, borderWidth: 1, flexDirection: "row", gap: 12, padding: 16 },
  choiceAbout: { fontSize: 14, lineHeight: 21 },
  choiceText: { flex: 1, gap: 4 },
  choiceTitle: { fontSize: 16, lineHeight: 23 },
  choices: { gap: 10 },
});
