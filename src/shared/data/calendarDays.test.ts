/**
 * @jest-environment node
 *
 * The mood calendar and streak, by the clock on the wall. Also part of
 * `npm run test:zones`.
 */
import "fake-indexeddb/auto";
import type { SQLiteDatabase } from "expo-sqlite";

import { runMigrations } from "./db";
import { createSqliteMoodRepository } from "./repositories/MoodRepository";
import { openWebDatabase, type SqlJsModule } from "./webDatabase";

beforeAll(() => {
  globalThis.TextDecoder = require("util").TextDecoder;
});

it("puts each check-in on the day it was made, at both ends of every day", async () => {
  const sql: SqlJsModule = await require("sql.js")();
  const db = (await openWebDatabase(sql, "calendar.db")) as unknown as SQLiteDatabase;
  await runMigrations(db);
  const mood = createSqliteMoodRepository(db);
  await db.withTransactionAsync(async () => {
    for (let day = 1; day <= 365; day += 1) {
      await mood.create({ createdAt: new Date(2026, 0, day, 0, 1).getTime(), level: 2 });
      await mood.create({ createdAt: new Date(2026, 0, day, 23, 59).getTime(), level: 4 });
    }
  });
  for (let month = 1; month <= 12; month += 1) {
    const cells = await mood.getCalendar(month, 2026);
    expect(cells).toHaveLength(new Date(2026, month, 0).getDate());
    for (const { averageLevel, entryCount } of cells) {
      expect([entryCount, averageLevel]).toEqual([2, 3]);
    }
  }
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "setTimeout"] });
  jest.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
  expect(await mood.getStreak()).toBe(365);
  jest.useRealTimers();
});
