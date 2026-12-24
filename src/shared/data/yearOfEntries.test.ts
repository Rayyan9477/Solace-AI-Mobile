/**
 * @jest-environment node
 *
 * A year of use, in the browser's database.
 */
import "fake-indexeddb/auto";
import type { SQLiteDatabase } from "expo-sqlite";

import { runMigrations } from "./db";
import { erasePersonalData, exportPersonalData } from "./personalData";
import { createSqliteJournalRepository } from "./repositories/JournalRepository";
import { createSqliteMoodRepository } from "./repositories/MoodRepository";
import { createSqliteSleepRepository } from "./repositories/SleepRepository";
import { openWebDatabase, type SqlJsModule } from "./webDatabase";
import { addDays, localDateKey } from "../utils/dates";

const TODAY = new Date(2026, 11, 24, 12);
const noon = (back: number): number => new Date(2026, 11, 24 - back, 12).getTime();

it("stays quick and correct after a year", async () => {
  globalThis.TextDecoder = require("util").TextDecoder;
  const sql: SqlJsModule = await require("sql.js")();
  const open = async () => {
    const db = (await openWebDatabase(sql, "year.db")) as unknown as SQLiteDatabase;
    await runMigrations(db);
    return db;
  };
  const first = await open();
  await first.withTransactionAsync(async () => {
    const mood = createSqliteMoodRepository(first);
    const journal = createSqliteJournalRepository(first);
    const sleep = createSqliteSleepRepository(first);
    for (let back = 0; back < 365; back += 1) {
      await mood.create({ createdAt: noon(back), level: ((back % 5) + 1) as 1 });
    }
    for (let back = 0; back < 200; back += 1) {
      await journal.create({
        body: `Day ${back}. ${"A long walk, and then the usual evening. ".repeat(20)}`,
        createdAt: noon(back),
      });
    }
    for (let back = 0; back < 300; back += 1) {
      const date = addDays(localDateKey(TODAY), -back);
      await sleep.create({ bedtime: noon(back) - 13 * 3_600_000, date, wokeUp: noon(back) - 5 * 3_600_000 });
    }
  });
  await first.closeAsync();

  // As on the next visit.
  const db = await open();
  const mood = createSqliteMoodRepository(db);
  const journal = createSqliteJournalRepository(db);
  const sleep = createSqliteSleepRepository(db);
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "setTimeout"], now: TODAY });
  expect(await mood.list()).toHaveLength(365);
  expect(await mood.getStreak()).toBe(365);
  expect((await mood.list({ limit: 1 }))[0]!.createdAt).toBe(noon(0));
  expect((await mood.getCalendar(2, 2026)).map(({ entryCount }) => entryCount)).toEqual(
    Array(28).fill(1),
  );
  expect(await journal.count()).toBe(200);
  expect((await journal.list({ limit: 3 })).map(({ body }) => body.split(".")[0])).toEqual([
    "Day 0", "Day 1", "Day 2",
  ]);
  const nights = await sleep.list();
  expect(nights).toHaveLength(300);
  expect(nights[0]!.date).toBe("2026-12-24");
  expect(nights[299]!.date).toBe(addDays("2026-12-24", -299));
  expect(await sleep.averageDurationMs()).toBe(8 * 3_600_000);

  // One more save, with everything already there.
  await mood.create({ createdAt: noon(0) + 1, level: 5 });
  expect(await mood.list()).toHaveLength(366);
  const file = JSON.parse(await exportPersonalData(db)) as Record<string, unknown[]>;
  expect([file.mood_entries!.length, file.journal_entries!.length, file.sleep_entries!.length])
    .toEqual([366, 200, 300]);
  await erasePersonalData(db);
  expect([await mood.list(), await journal.list(), await sleep.list()]).toEqual([[], [], []]);
  jest.useRealTimers();
  // Saves 865 things for real: two seconds here, more on a busy machine.
}, 20_000);
