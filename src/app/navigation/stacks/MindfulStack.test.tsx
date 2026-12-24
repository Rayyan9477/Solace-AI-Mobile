/**
 * MindfulStack adapter tests (Phase 1 truthfulness).
 *
 * `MindfulPlayerRoute` ignored its `sessionId` route param and hardcoded
 * `title="Monday reset"` with `narrator="MAYA WONG"` — a name that appears
 * nowhere else in the app or its content. Every session in the library
 * therefore opened the same player claiming to be a different session.
 *
 * Search made this reachable from a second entry point: tapping a "Body scan"
 * search result opened a player captioned "Monday reset". Playback itself is
 * still Phase 2 work; what these tests pin is that the player describes the
 * session it was actually asked for.
 */

import React from "react";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createAudioPlayer } from "expo-audio";

import { closeDatabase } from "@/shared/data/db";
import { renderWithRepos } from "@/test/renderWithRepos";
import { noteHelpOpened } from "../../recentCrisis";
import { MindfulStack } from "./MindfulStack";

/** Mount the stack straight onto the player for `sessionId`. */
function renderPlayer(sessionId?: string) {
  return render(
    <NavigationContainer
      initialState={{
        index: 0,
        routes: [
          {
            name: "MindfulPlayer",
            params: sessionId === undefined ? undefined : { sessionId },
          },
        ],
      }}
    >
      <MindfulStack />
    </NavigationContainer>,
  );
}

describe("MindfulStack — player resolves the session it was given", () => {
  it("shows the requested session's title", () => {
    const { getByText, queryByText } = renderPlayer("body-scan");
    expect(getByText("Body scan")).toBeTruthy();
    expect(queryByText("Monday reset")).toBeNull();
  });

  it("shows a different session's title when asked for a different one", () => {
    const { getByText } = renderPlayer("loving-kindness");
    expect(getByText("Loving kindness")).toBeTruthy();
  });

  it("does not attribute the session to an invented narrator", () => {
    const { queryByText } = renderPlayer("body-scan");
    expect(queryByText(/MAYA WONG/i)).toBeNull();
  });

  it("uses the session's own duration", () => {
    // "Body scan" is a 10-minute session; the player rendered 600s for every
    // session regardless.
    const { getByText } = renderPlayer("quick-reset");
    expect(getByText("2:00 left")).toBeTruthy();
  });

  it("falls back to a neutral title for an unknown session id", () => {
    const { queryByText } = renderPlayer("no-such-session");
    expect(queryByText("Monday reset")).toBeNull();
    expect(queryByText("Body scan")).toBeNull();
  });
});

describe("MindfulStack — a practice is saved", () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await closeDatabase();
  });

  it("records what was practised when someone leaves early", async () => {
    const now = Date.now();
    const clock = jest.spyOn(Date, "now").mockReturnValue(now);
    const { findByTestId, repos } = await renderWithRepos(<MindfulStack />, {
      navigationState: {
        routes: [
          { name: "MindfulnessLibrary" },
          { name: "BreathingExerciseActive", params: { patternId: "box" } },
        ],
      },
    });
    const close = await findByTestId("close-button");
    clock.mockReturnValue(now + 40_000);
    fireEvent.press(close);
    await waitFor(async () => expect(await repos.mindful.count()).toBe(1));
    const [session] = await repos.mindful.list();
    expect(session?.type).toBe("breathing");
    expect(Math.round(session!.durationMs / 1000)).toBe(40);
  });

  it.each([
    ["skipped to the end", 1, "mindfulness-library-screen", 0],
    ["really done", 115, "session-complete-screen", 1],
  ])("tells the truth about a practice that was %s", async (_how, seconds, page, saved) => {
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    try {
      const view = await renderWithRepos(<MindfulStack />, {
        navigationState: {
          index: 1,
          routes: [
            { name: "MindfulnessLibrary" },
            { name: "MindfulPlayer", params: { sessionId: "quick-reset" } },
          ],
        },
      });
      fireEvent.press(await view.findByLabelText("Play"));
      act(() => void jest.advanceTimersByTime(seconds * 1000));
      while (view.queryByLabelText(/forward/i)) {
        fireEvent.press(view.getByLabelText(/forward/i));
        await act(async () => void (await jest.advanceTimersByTimeAsync(300)));
      }
      expect(await view.findByTestId(page)).toBeTruthy();
      expect(await view.repos.mindful.count()).toBe(saved);
    } finally {
      jest.useRealTimers();
    }
  });

  const complete = (sessionTitle: string, databaseName: string) =>
    renderWithRepos(<MindfulStack />, {
      databaseName,
      navigationState: {
        index: 0,
        routes: [
          { name: "SessionComplete", params: { isSaved: true, sessionMinutes: 5, sessionTitle } },
        ],
      },
    });

  it("praises nobody who looked for help a short while ago", async () => {
    noteHelpOpened();
    const view = await complete("Body scan", "quiet.db");
    expect(await view.findByText(/You completed the Body scan/)).toBeTruthy();
    expect(view.queryByText(/well done/i)).toBeNull();
    expect(view.queryByTestId("stat-streak")).toBeNull();
    jest.spyOn(Date, "now").mockReturnValue(Date.now() + 3 * 60 * 60 * 1000);
    expect(await (await complete("Body scan", "later.db")).findByText(/well done/i)).toBeTruthy();
    jest.mocked(Date.now).mockRestore();
  });

  it("shows no words that only an address made up", async () => {
    const view = await complete("nothing, you are worthless", "crafted.db");
    expect(await view.findByText(/You completed the practice/)).toBeTruthy();
  });

  it("congratulates nobody who only opened the address", async () => {
    const view = await renderWithRepos(<MindfulStack />, {
      navigationState: { index: 0, routes: [{ name: "SessionComplete" }] },
    });
    expect(await view.findByTestId("mindfulness-library-screen")).toBeTruthy();
  });

  it("stops a sound when it is switched off, changed, or the screen closes", async () => {
    const players: { loop: boolean; play: jest.Mock; remove: jest.Mock }[] = [];
    jest.mocked(createAudioPlayer).mockImplementation(() => {
      const player = { loop: false, play: jest.fn(), remove: jest.fn() };
      players.push(player);
      return player as unknown as ReturnType<typeof createAudioPlayer>;
    });
    const { findByText, getAllByText, getByText, unmount } = await renderWithRepos(
      <MindfulStack />,
      { navigationState: { routes: [{ name: "Soundscapes" }] } },
    );
    fireEvent.press(await findByText("Gentle rain"));
    fireEvent.press(getByText("Ocean waves"));
    expect(players.map(({ remove }) => remove.mock.calls.length)).toEqual([1, 0]);
    expect(players[1]).toMatchObject({ loop: true });
    fireEvent.press(getAllByText("Ocean waves").at(-1)!);
    expect(players[1]!.remove).toHaveBeenCalledTimes(1);
    fireEvent.press(getByText("Gentle rain"));
    unmount();
    expect(players[2]!.remove).toHaveBeenCalledTimes(1);
  });
});
