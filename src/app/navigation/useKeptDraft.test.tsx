import React from "react";
import { act, render } from "@testing-library/react-native";

import { useKeptDraft } from "./useKeptDraft";

let mockKept: unknown = null;
let mockRead: Promise<void> = Promise.resolve();
const mockDrafts = {
  keep: jest.fn(async (_kind: string, draft: unknown) => {
    mockKept = draft;
  }),
  read: async () => {
    await mockRead;
    return mockKept;
  },
};
const mockRepositories = { drafts: mockDrafts, isReady: true };
jest.mock("../providers/RepositoryProvider", () => ({ useRepositories: () => mockRepositories }));

const bringBack = jest.fn();
let forget: () => void;
function Page({ id, text }: { id?: string; text: string }): React.ReactElement {
  const kept = useKeptDraft({
    bringBack, draft: { text }, id, isDirty: text !== "", isReady: true, kind: "journal",
  });
  forget = kept.forget;
  return kept.notice;
}
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

beforeEach(() => {
  jest.useFakeTimers();
  bringBack.mockClear();
  mockKept = null;
  mockRead = Promise.resolve();
});
afterEach(() => jest.useRealTimers());

it("keeps the last words when the page goes before two seconds are over", async () => {
  const view = render(<Page text="" />);
  await wait(0);
  view.rerender(<Page text="almost lost" />);
  view.unmount();
  await wait(0);
  expect(mockKept).toEqual({ text: "almost lost" });
});

it("does not bring back what was taken out again", async () => {
  const view = render(<Page text="" />);
  await wait(0);
  view.rerender(<Page text="something private" />);
  await wait(2100);
  expect(mockKept).toEqual({ text: "something private" });
  view.rerender(<Page text="" />);
  await wait(500);
  view.unmount();
  await wait(0);
  expect(mockKept).toBeNull();
});

it("writes nothing any more once it is saved or thrown away", async () => {
  const view = render(<Page text="" />);
  await wait(0);
  view.rerender(<Page text="saved" />);
  act(() => forget());
  view.unmount();
  await wait(5000);
  expect(mockKept).toBeNull();
});

it("brings the earlier draft back also to someone who types while the diary opens", async () => {
  mockKept = { text: "an hour of writing" };
  let open = (): void => undefined;
  mockRead = new Promise((resolve) => {
    open = resolve;
  });
  const view = render(<Page text="" />);
  view.rerender(<Page text="a" />);
  await wait(5000);
  // Not overwritten before it was read.
  expect(mockKept).toEqual({ text: "an hour of writing" });
  await act(async () => open());
  expect(bringBack).toHaveBeenCalledWith({ text: "an hour of writing" });
});

it("leaves a changed entry alone that is being changed anew", async () => {
  mockKept = { text: "older change" };
  render(<Page id="entry" text="newer change" />);
  await wait(0);
  expect(bringBack).not.toHaveBeenCalled();
});
