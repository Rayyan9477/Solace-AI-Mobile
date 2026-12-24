import { closeDatabase, openDatabase } from "../db";
import { createSqliteDraftRepository } from "./DraftRepository";
import { createSqliteJournalRepository } from "./JournalRepository";
import { createSqliteThoughtRecordRepository } from "./ThoughtRecordRepository";

afterEach(() => closeDatabase());

it("keeps one draft per entry, and forgets it with the entry", async () => {
  const db = await openDatabase("drafts.db");
  const drafts = createSqliteDraftRepository(db);
  const journal = createSqliteJournalRepository(db);
  const thoughts = createSqliteThoughtRecordRepository(db);
  const entry = await journal.create({ body: "saved" });
  const record = await thoughts.save({
    action: "", distortions: [], emotion: "", reframe: "", situation: "saved", thought: "",
  });

  await drafts.keep("journal", { body: "new" });
  await drafts.keep("journal", { body: "changed" }, entry.id);
  await drafts.keep("thought", { situation: "changed" }, record.id);
  expect(await drafts.read("journal")).toEqual({ body: "new" });
  expect(await drafts.read("thought", record.id)).toEqual({ situation: "changed" });

  await journal.delete(entry.id);
  await thoughts.delete(record.id);
  expect(await drafts.read("journal", entry.id)).toBeNull();
  expect(await drafts.read("thought", record.id)).toBeNull();
  expect(await drafts.read("journal")).toEqual({ body: "new" });
});
