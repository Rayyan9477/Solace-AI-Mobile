/** A word from whoever runs Solace reaches people, and only that. */
import React from "react";
import { Platform } from "react-native";
import { act, render } from "@testing-library/react-native";

import { AppNotices } from "./AppNotices";

jest.mock("../shared/platform/isOnline", () => ({
  watchOnline: () => () => undefined,
}));

const realFetch = global.fetch;
const answer = (json: object, ok = true) => {
  global.fetch = jest.fn(async () => ({ json: async () => json, ok })) as never;
};
beforeEach(() => jest.replaceProperty(Platform, "OS", "web"));
afterEach(() => {
  jest.restoreAllMocks();
  global.fetch = realFetch;
});
const open = async () => {
  const view = render(<AppNotices />);
  await act(async () => undefined);
  return view;
};

it("shows the message, past any saved copy", async () => {
  answer({ message: "Chat is off from 22:00 to 23:00." });
  const view = await open();
  expect(view.getByText("Chat is off from 22:00 to 23:00.")).toBeTruthy();
  expect(global.fetch).toHaveBeenCalledWith(
    "/status.json",
    expect.objectContaining({ cache: "no-store" }),
  );
});

it.each([[{ message: "" }, true], [{}, true], [{ message: "x" }, false], [{ message: 5 }, true]])(
  "shows nothing for %j (ok: %s)",
  async (json, ok) => {
    answer(json, ok);
    expect((await open()).queryByTestId("status-notice")).toBeNull();
  },
);
