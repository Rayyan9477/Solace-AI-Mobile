/**
 * @jest-environment node
 *
 * Real SQLite (sql.js) and a real IndexedDB implementation: these repositories
 * hold people's journals, so this is not the place for a mock.
 */
import "fake-indexeddb/auto";
import type { SQLiteDatabase } from "expo-sqlite";

import { runMigrations } from "./db";
import { createSqliteJournalRepository } from "./repositories/JournalRepository";
import { createSqliteMoodRepository } from "./repositories/MoodRepository";
import { createSqliteSettingsRepository } from "./repositories/SettingsRepository";
import { createSqliteThoughtRecordRepository } from "./repositories/ThoughtRecordRepository";
import { erasePersonalData, exportPersonalData } from "./personalData";
import { openWebDatabase, type SqlJsModule } from "./webDatabase";

let sql: SqlJsModule;
let counter = 0;

beforeAll(async () => {
  // Expo installs its own TextDecoder in Jest, which cannot read file names out
  // of WebAssembly memory. Browsers, where this code runs, have a native one.
  globalThis.TextDecoder = require("util").TextDecoder;
  sql = await require("sql.js")();
});

const uniqueName = (): string => `test-${(counter += 1)}.db`;

async function open(name: string): Promise<SQLiteDatabase> {
  const db = (await openWebDatabase(sql, name)) as unknown as SQLiteDatabase;
  await runMigrations(db);
  return db;
}

describe("browser database", () => {
  it("keeps a journal entry after the page is closed and reopened", async () => {
    const name = uniqueName();
    const first = await open(name);
    await createSqliteJournalRepository(first).create({
      title: "A quiet morning",
      body: "Rain, and it's \"fine\" — really; DROP TABLE x;",
      moodLevel: 4,
      hashtags: ["calm"],
    });
    await first.closeAsync();

    const entries = await createSqliteJournalRepository(await open(name)).list();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      title: "A quiet morning",
      body: "Rain, and it's \"fine\" — really; DROP TABLE x;",
    });
  });

  it("does not lose entries written from two tabs", async () => {
    const name = uniqueName();
    const [a, b] = [await open(name), await open(name)];
    const [moodA, moodB] = [a, b].map(createSqliteMoodRepository);
    await moodA!.create({ level: 2 });
    await moodB!.create({ level: 4 });
    // Truly at once, repeatedly: this is where the last tab to save would win.
    await Promise.all(
      [1, 2, 3, 4, 5].flatMap(() => [
        moodA!.create({ level: 3 }),
        moodB!.create({ level: 5 }),
      ]),
    );
    expect(await moodA!.list()).toHaveLength(12);
    expect(await moodB!.list()).toHaveLength(12);
  });

  it("keeps different databases apart", async () => {
    const [mine, theirs] = [await open(uniqueName()), await open(uniqueName())];
    await createSqliteMoodRepository(mine).create({ level: 1 });
    expect(await createSqliteMoodRepository(theirs).list()).toEqual([]);
  });

  it("rejects a write it could not save, and does not pretend it worked", async () => {
    const db = await open(uniqueName());
    const settings = createSqliteSettingsRepository(db);
    await settings.set({ key: "k", value: "saved" });
    const put = jest
      .spyOn(IDBObjectStore.prototype, "put")
      // How browsers report a full disk.
      .mockImplementationOnce(function (this: IDBObjectStore) {
        this.transaction.abort();
        return {} as IDBRequest<IDBValidKey>;
      });
    await expect(settings.set({ key: "k", value: "lost" })).rejects.toThrow("Could not save");
    put.mockRestore();
    await expect(settings.getValue("k")).resolves.toBe("saved");
    await settings.set({ key: "k", value: "again" });
    await expect(settings.getValue("k")).resolves.toBe("again");
  });

  it("rolls back a failed transaction", async () => {
    const db = await open(uniqueName());
    await expect(
      db.withTransactionAsync(async () => {
        await db.runAsync(
          "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
          ["a", "b", 1],
        );
        throw new Error("stop");
      }),
    ).rejects.toThrow("stop");
    await expect(
      createSqliteSettingsRepository(db).getValue("a"),
    ).resolves.toBeNull();
  });

  it("saves a thought record, and changes it in place", async () => {
    const thoughts = createSqliteThoughtRecordRepository(await open(uniqueName()));
    const content = {
      action: "Ask for one more day",
      distortions: ["Catastrophizing"],
      emotion: "Dread",
      reframe: "I have done this before",
      situation: "Deadline moved up",
      thought: "I'll never finish",
    };
    const { id, createdAt } = await thoughts.save(content);
    await thoughts.save({ ...content, emotion: "Calmer" }, id);
    expect(await thoughts.list()).toEqual([
      { ...content, createdAt, emotion: "Calmer", id },
    ]);
    await thoughts.delete(id);
    expect(await thoughts.byId(id)).toBeNull();
  });

  it("exports everything a person saved, and erases all of it", async () => {
    const db = await open(uniqueName());
    await createSqliteMoodRepository(db).create({ level: 4, note: "walked home" });
    await createSqliteJournalRepository(db).create({ body: "private words" });
    await createSqliteSettingsRepository(db).set({ key: "profile.name", value: "Sam" });

    const exported = await exportPersonalData(db);
    for (const text of ["walked home", "private words", "Sam"]) {
      expect(exported).toContain(text);
    }
    expect(exported).not.toContain("sync_status");

    await erasePersonalData(db);
    const rest = JSON.parse(await exportPersonalData(db)) as Record<string, unknown>;
    expect(Object.values(rest).filter(Array.isArray).flat()).toEqual([]);
  });

  it("leaves nothing readable in the file, neither after one deletion nor after all", async () => {
    const name = uniqueName();
    const db = await open(name);
    const journal = createSqliteJournalRepository(db);
    const file = () =>
      new Promise<string>((resolve) => {
        const request = indexedDB.open("solace-storage", 1);
        request.onsuccess = () => {
          const saved = request.result.transaction("databases").objectStore("databases").get(name);
          saved.onsuccess = () => resolve(Buffer.from(saved.result.bytes).toString("latin1"));
        };
      });
    const { id } = await journal.create({ body: "first secret", hashtags: [] });
    await journal.create({ body: "second secret", hashtags: [] });
    expect(await file()).toContain("first secret");
    await journal.delete(id);
    expect(await file()).not.toContain("first secret");
    await erasePersonalData(db);
    expect(await file()).not.toContain("second secret");
  });

  it("exports every table that holds what people wrote", async () => {
    // A new table that is forgotten in the export should fail here.
    const db = await open(uniqueName());
    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    );
    const exported = JSON.parse(await exportPersonalData(db)) as Record<string, unknown>;
    expect(tables.map(({ name }) => name).filter((name) => !(name in exported))).toEqual([
      "sync_queue",
    ]);
  });
});
