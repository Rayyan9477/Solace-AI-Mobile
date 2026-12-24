import AsyncStorage from "@react-native-async-storage/async-storage";

import { createConversationIndex } from "./conversationIndex";

const make = (n: number, lastActivityAt = n) => ({
  sessionId: `session-${n}`,
  threadId: `thread-${n}`,
  createdAt: n,
  lastActivityAt,
  messageCount: 0,
});

beforeEach(() => AsyncStorage.clear());

describe("conversation index", () => {
  it("lists the most recently active first and updates in place", async () => {
    const index = createConversationIndex();
    await index.put("user-1", make(1));
    await index.put("user-1", make(2));
    await index.put("user-1", { ...make(1, 9), messageCount: 2 });
    const list = await index.list("user-1");
    expect(list.map((c) => [c.sessionId, c.messageCount])).toEqual([
      ["session-1", 2],
      ["session-2", 0],
    ]);
  });

  it("never shows one user another user's conversations", async () => {
    const index = createConversationIndex();
    await index.put("user-1", make(1));
    await expect(index.list("user-2")).resolves.toEqual([]);
    await expect(index.get("user-2", "session-1")).resolves.toBeNull();
  });

  it("keeps both of two simultaneous writes", async () => {
    const index = createConversationIndex();
    await Promise.all([
      index.put("user-1", make(1)),
      index.put("user-1", make(2)),
    ]);
    await expect(index.list("user-1")).resolves.toHaveLength(2);
  });

  it("forgets just the one that is taken off the list", async () => {
    const index = createConversationIndex();
    await index.put("user-1", make(1));
    await index.put("user-1", make(2));
    await index.remove("user-1", "session-1");
    expect((await index.list("user-1")).map(({ sessionId }) => sessionId)).toEqual(["session-2"]);
  });
});
