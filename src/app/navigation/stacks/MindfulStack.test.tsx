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
import { render } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";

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
    expect(getByText("2:00")).toBeTruthy();
  });

  it("falls back to a neutral title for an unknown session id", () => {
    const { queryByText } = renderPlayer("no-such-session");
    expect(queryByText("Monday reset")).toBeNull();
    expect(queryByText("Body scan")).toBeNull();
  });
});
