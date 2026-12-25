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
import { openWebDatabase, type SqlJsModule, type WebDatabase } from "./webDatabase";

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
      .mockImplementation(function (this: IDBObjectStore) {
        this.transaction.abort();
        return {} as IDBRequest<IDBValidKey>;
      });
    await expect(settings.set({ key: "k", value: "lost" })).rejects.toThrow("Could not save");
    put.mockRestore();
    await expect(settings.getValue("k")).resolves.toBe("saved");
    await settings.set({ key: "k", value: "again" });
    await expect(settings.getValue("k")).resolves.toBe("again");
  });

  it("leaves nothing open when its page is left, and saves when it is back", async () => {
    const page = new EventTarget();
    const before = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "window", { configurable: true, value: page });
    const safari = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { vendor: "Apple Computer, Inc." },
    });
    try {
      const name = uniqueName();
      const mood = createSqliteMoodRepository(await open(name));
      // Left at a different moment of saving each time.
      for (let turns = 0; turns < 10; turns += 1) {
        const saving = mood.create({ level: 4 });
        for (let turn = 0; turn < turns * 3; turn += 1) await new Promise(setImmediate);
        page.dispatchEvent(new Event("pagehide"));
        await new Promise((resolve) => setTimeout(resolve, 5));
        page.dispatchEvent(new Event("pageshow"));
        await saving;
        expect(await mood.list()).toHaveLength(turns + 1);
      }
    } finally {
      if (safari) Object.defineProperty(globalThis, "navigator", safari);
      else delete (globalThis as { navigator?: unknown }).navigator;
      if (before) Object.defineProperty(globalThis, "window", before);
      else delete (globalThis as { window?: unknown }).window;
    }
  });

  it("starts nothing while its page is left", async () => {
    const page = new EventTarget();
    const before = Object.getOwnPropertyDescriptor(globalThis, "window");
    Object.defineProperty(globalThis, "window", { configurable: true, value: page });
    try {
      const mood = createSqliteMoodRepository(await open(uniqueName()));
      page.dispatchEvent(new Event("pagehide"));
      const start = jest.spyOn(IDBDatabase.prototype, "transaction");
      const saving = mood.create({ level: 4 });
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(start).not.toHaveBeenCalled();
      page.dispatchEvent(new Event("pageshow"));
      await saving;
      start.mockRestore();
      expect(await mood.list()).toHaveLength(1);
    } finally {
      if (before) Object.defineProperty(globalThis, "window", before);
      else delete (globalThis as { window?: unknown }).window;
    }
  });

  it("says so when something else holds the storage, instead of waiting on", async () => {
    const mood = createSqliteMoodRepository(await open(uniqueName()));
    // Never ends, like that of a page a browser has frozen.
    const holder = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("solace-storage", 1);
      request.onsuccess = () => resolve(request.result);
    });
    let isHolding = true;
    const store = holder.transaction("databases", "readwrite").objectStore("databases");
    const goOn = (): void => {
      if (isHolding) store.get("x").onsuccess = goOn;
    };
    goOn();
    const realSetTimeout = globalThis.setTimeout;
    const later = jest.spyOn(globalThis, "setTimeout");
    later.mockImplementation(((work: () => void, ms: number) =>
      realSetTimeout(work, ms === 10_000 ? 50 : ms)) as never);
    await expect(mood.create({ level: 4 })).rejects.toThrow();
    later.mockRestore();
    isHolding = false;
    await mood.create({ level: 5 });
    expect((await mood.list()).map(({ level }) => level)).toEqual([5]);
    holder.close();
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

  it("does not say nothing was erased when only the tidying up after it failed", async () => {
    const db = await open(uniqueName());
    await createSqliteMoodRepository(db).create({ level: 1, note: "gone" });
    const full = jest.fn().mockRejectedValue(new Error("database or disk is full"));
    const exec = db.execAsync.bind(db);
    db.execAsync = (sql) => (sql === "VACUUM" ? full() : exec(sql));
    await expect(erasePersonalData(db)).resolves.toBeUndefined();
    expect(full).toHaveBeenCalled();
    await expect(createSqliteMoodRepository(db).list()).resolves.toEqual([]);
  });

  // Safari does this to pages that were in the background for a while.
  it("opens the storage again when the browser has closed it", async () => {
    const mood = createSqliteMoodRepository(await open(uniqueName()));
    const closed = () => {
      throw new DOMException("The database connection is closing.", "InvalidStateError");
    };
    const transaction = jest.spyOn(IDBDatabase.prototype, "transaction");
    transaction.mockImplementationOnce(closed);
    await mood.create({ level: 4 });
    // While saving, not only while reading.
    transaction.mockRestore();
    const real = IDBDatabase.prototype.transaction;
    let isClosed = true;
    const later = jest.spyOn(IDBDatabase.prototype, "transaction").mockImplementation(function (
      this: IDBDatabase,
      ...args
    ) {
      if (args[1] === "readwrite" && isClosed) {
        isClosed = false;
        return closed();
      }
      return real.apply(this, args);
    });
    await mood.create({ level: 5 });
    later.mockRestore();
    expect((await mood.list()).map(({ level }) => level).sort()).toEqual([4, 5]);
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

describe("a damaged file", () => {
  const raw = () =>
    new Promise<IDBDatabase>((done) => {
      const request = indexedDB.open("solace-storage", 1);
      request.onsuccess = () => done(request.result);
    });
  const stored = async (key: string): Promise<any> => {
    const idb = await raw();
    return new Promise((done) => {
      const read = idb.transaction("databases").objectStore("databases").get(key);
      read.onsuccess = () => {
        idb.close();
        done(read.result);
      };
    });
  };
  const put = async (key: string, value: unknown): Promise<void> => {
    const idb = await raw();
    await new Promise<void>((done) => {
      const transaction = idb.transaction("databases", "readwrite");
      transaction.objectStore("databases").put(value, key);
      transaction.oncomplete = () => done();
    });
    idb.close();
  };
  const damage = async (name: string, how: (bytes: Uint8Array) => Uint8Array): Promise<void> => {
    const file = await stored(name);
    await put(name, { ...file, bytes: how(file.bytes) });
  };
  const web = (db: SQLiteDatabase) => db as unknown as WebDatabase;
  /** Closes it once the copy is taken, which nobody waits for. */
  const close = async (db: SQLiteDatabase) => {
    await db.getAllAsync("SELECT 1");
    await db.closeAsync();
  };
  const twoVisits = async (): Promise<string> => {
    const name = uniqueName();
    const first = await open(name);
    await createSqliteJournalRepository(first).create({ body: "The first day" });
    await close(first);
    // The copy is taken when it is opened, and then left alone for a day.
    const second = await open(name);
    await close(second);
    return name;
  };

  it.each([
    ["full of nonsense", (bytes: Uint8Array) => bytes.map((_, at) => at % 251)],
    ["cut in half", (bytes: Uint8Array) => bytes.slice(0, bytes.length / 2)],
    ["empty", () => new Uint8Array(0)],
  ])("%s gives way to the copy, and is kept aside", async (_name, how) => {
    const name = await twoVisits();
    const third = await open(name);
    await createSqliteJournalRepository(third).create({ body: "Later that day" });
    await close(third);
    await damage(name, how);

    const db = await open(name);
    expect((await createSqliteJournalRepository(db).list()).map(({ body }) => body)).toEqual(["The first day"]);
    expect(web(db).recovery?.from).toBeGreaterThan(Date.now() - 60_000);
    // Still told after a reload, until someone has seen it.
    await createSqliteJournalRepository(db).create({ body: "Again" });
    await close(db);
    const again = await open(name);
    expect(await createSqliteJournalRepository(again).count()).toBe(2);
    expect(web(again).recovery).not.toBeNull();
    await web(again).forgetDamagedAsync();
    await close(again);
    expect(web(await open(name)).recovery).toBeNull();
  });

  it("without a copy starts empty, and says so", async () => {
    const name = uniqueName();
    const first = await open(name);
    await createSqliteJournalRepository(first).create({ body: "Lost" });
    await close(first);
    await damage(name, (bytes) => bytes.slice(0, 100));
    const db = await open(name);
    expect(await createSqliteJournalRepository(db).count()).toBe(0);
    expect(web(db).recovery).toMatchObject({ from: null });
    expect(web(db).recovery?.damaged).toHaveLength(100);
  });

  it("nothing deleted, changed or erased lives on in the copy", async () => {
    const name = await twoVisits();
    const words = (bytes: Uint8Array): string => Buffer.from(bytes).toString("latin1");
    const db = await open(name);
    const journal = createSqliteJournalRepository(db);
    expect(words((await stored(`${name}#copy`)).bytes)).toContain("The first day");
    const [entry] = await journal.list();
    await journal.update(entry!.id, { body: "Rewritten" });
    expect(words((await stored(`${name}#copy`)).bytes)).not.toContain("The first day");
    await journal.delete(entry!.id);
    expect(words((await stored(`${name}#copy`)).bytes)).not.toContain("Rewritten");
    await erasePersonalData(db);
    expect(await stored(`${name}#copy`)).toBeUndefined();
  });

  it("a full device keeps the diary, without a copy", async () => {
    const name = uniqueName();
    const first = await open(name);
    await createSqliteJournalRepository(first).create({ body: "Kept" });
    await close(first);
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function put(value: unknown, key?: IDBValidKey) {
      const request = original.call(this, value, key);
      if (String(key).endsWith("#copied-at")) this.transaction.abort();
      return request;
    };
    const db = await open(name);
    expect(await createSqliteJournalRepository(db).count()).toBe(1);
    await createSqliteJournalRepository(db).create({ body: "And more" });
    IDBObjectStore.prototype.put = original;
    expect(await createSqliteJournalRepository(db).count()).toBe(2);
  });

  it("a changed setting does not live on in the copy", async () => {
    const name = await twoVisits();
    const db = await open(name);
    const settings = createSqliteSettingsRepository(db);
    await settings.set({ key: "contact", value: "Former friend" });
    await createSqliteJournalRepository(db).delete((await createSqliteJournalRepository(db).list())[0]!.id);
    const words = async () => Buffer.from((await stored(`${name}#copy`)).bytes).toString("latin1");
    expect(await words()).toContain("Former friend");
    await settings.set({ key: "contact", value: "Someone else" });
    expect(await words()).not.toContain("Former friend");
  });

  it("deleting works on a device with no room for a second copy", async () => {
    const name = await twoVisits();
    const db = await open(name);
    const journal = createSqliteJournalRepository(db);
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function put(value: unknown, key?: IDBValidKey) {
      const request = original.call(this, value, key);
      if (String(key).endsWith("#copied-at")) this.transaction.abort();
      return request;
    };
    await journal.delete((await journal.list())[0]!.id);
    IDBObjectStore.prototype.put = original;
    expect(await journal.count()).toBe(0);
    expect(await stored(`${name}#copy`)).toBeUndefined();
  });
});
