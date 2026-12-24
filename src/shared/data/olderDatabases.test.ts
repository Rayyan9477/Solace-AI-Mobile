/**
 * @jest-environment node
 *
 * Someone updates the app: what they saved with any earlier version is still
 * there, and they can go on. Real SQLite, as a browser has it.
 */
import "fake-indexeddb/auto";
import type { SQLiteDatabase } from "expo-sqlite";

import { getSchemaVersion, runMigrations } from "./db";
import { LATEST_VERSION, MIGRATIONS } from "./migrations";
import { exportPersonalData } from "./personalData";
import { createSqliteChatRepository } from "./repositories/ChatRepository";
import { createSqliteInboxRepository } from "./repositories/InboxRepository";
import { createSqliteJournalRepository } from "./repositories/JournalRepository";
import { createSqliteMindfulRepository } from "./repositories/MindfulRepository";
import { createSqliteMoodRepository } from "./repositories/MoodRepository";
import { createSqliteSettingsRepository } from "./repositories/SettingsRepository";
import { createSqliteSleepRepository } from "./repositories/SleepRepository";
import { createSqliteThoughtRecordRepository } from "./repositories/ThoughtRecordRepository";
import { openWebDatabase, type SqlJsModule } from "./webDatabase";

let sql: SqlJsModule;

beforeAll(async () => {
  globalThis.TextDecoder = require("util").TextDecoder;
  sql = await require("sql.js")();
});

const AT = new Date(2026, 5, 10, 8).getTime();

/** One row for every table, written as the version that brought the table wrote it. */
const ROWS: Readonly<Record<number, readonly string[]>> = {
  1: [
    `INSERT INTO mood_entries (id, level, note, influences, created_at, updated_at)
       VALUES ('mood', 4, 'walked home', '["sleep"]', ${AT}, ${AT})`,
    `INSERT INTO journal_entries (id, title, body, mood_level, hashtags, created_at, updated_at)
       VALUES ('entry', 'Morning', 'Rain all day', 3, '["calm"]', ${AT}, ${AT})`,
    `INSERT INTO sleep_entries (id, bedtime, woke_up, quality, feelings, date, updated_at)
       VALUES ('night', ${AT - 28_800_000}, ${AT}, 4, '["rested"]', '2026-06-10', ${AT})`,
    `INSERT INTO chat_conversations (id, title, mode, last_message_at, updated_at)
       VALUES ('talk', 'Work', 'cbt', ${AT}, ${AT})`,
    `INSERT INTO chat_messages (id, conversation_id, role, content, created_at, updated_at)
       VALUES ('said', 'talk', 'user', 'A long day', ${AT}, ${AT})`,
    `INSERT INTO settings (key, value, updated_at) VALUES ('profile.name', 'Sam', ${AT})`,
  ],
  2: [
    `INSERT INTO mindful_sessions (id, type, duration_ms, completed_at, created_at, updated_at)
       VALUES ('practice', 'breathing', 120000, ${AT}, ${AT}, ${AT})`,
  ],
  3: [
    `INSERT INTO thought_records
       (id, situation, thought, distortions, emotion, reframe, action, created_at, updated_at)
       VALUES ('thought', 'Deadline', 'Never', '["Catastrophizing"]', 'Dread', 'Done it before',
               'Ask', ${AT}, ${AT})`,
  ],
  4: [`INSERT INTO inbox_items (id, kind, due_at, read_at) VALUES ('due', 'mood', ${AT}, NULL)`],
};

async function madeBy(version: number, name: string): Promise<void> {
  const db = (await openWebDatabase(sql, name)) as unknown as SQLiteDatabase;
  for (const migration of MIGRATIONS.filter((one) => one.version <= version)) {
    if (migration.apply) await migration.apply(db);
    else await db.execAsync(migration.up);
    for (const row of ROWS[migration.version] ?? []) await db.execAsync(row);
  }
  await db.execAsync(`PRAGMA user_version = ${version}`);
  await db.closeAsync();
}

const versions = Array.from({ length: LATEST_VERSION }, (_, i) => i + 1);

it("has rows to check for every version there is", () => {
  expect(Object.keys(ROWS).map(Number)).toEqual(versions);
});

it.each(versions)("keeps what was saved by version %i", async (version) => {
  const name = `made-by-${version}.db`;
  await madeBy(version, name);
  const db = (await openWebDatabase(sql, name)) as unknown as SQLiteDatabase;
  expect(await getSchemaVersion(db)).toBe(version);
  await runMigrations(db);
  expect(await getSchemaVersion(db)).toBe(LATEST_VERSION);

  const chat = createSqliteChatRepository(db);
  const [mood, journal, sleep, mindful, thoughts, inbox] = [
    createSqliteMoodRepository(db),
    createSqliteJournalRepository(db),
    createSqliteSleepRepository(db),
    createSqliteMindfulRepository(db),
    createSqliteThoughtRecordRepository(db),
    createSqliteInboxRepository(db),
  ] as const;

  expect(await mood.list()).toMatchObject([
    { createdAt: AT, influences: ["sleep"], level: 4, note: "walked home" },
  ]);
  expect(await journal.list()).toMatchObject([
    { body: "Rain all day", hashtags: ["calm"], moodLevel: 3, title: "Morning" },
  ]);
  expect(await sleep.list()).toMatchObject([
    { date: "2026-06-10", feelings: ["rested"], quality: 4, wokeUp: AT },
  ]);
  expect(await chat.listConversations()).toMatchObject([{ id: "talk", title: "Work" }]);
  expect(await chat.listMessages("talk")).toMatchObject([{ content: "A long day" }]);
  expect(await createSqliteSettingsRepository(db).getValue("profile.name")).toBe("Sam");
  expect((await mindful.list()).map(({ id }) => id)).toEqual(version >= 2 ? ["practice"] : []);
  expect((await thoughts.list()).map(({ id }) => id)).toEqual(version >= 3 ? ["thought"] : []);
  expect((await inbox.list()).map(({ id }) => id)).toEqual(version >= 4 ? ["due"] : []);

  // And what the new version brought can be used, beside the old.
  await sleep.update("night", {
    stages: { awakeMinutes: 10, coreMinutes: 300, deepMinutes: 90, remMinutes: 80 },
  });
  expect((await sleep.byId("night"))?.stages?.deepMinutes).toBe(90);
  await mindful.create({ durationMs: 60_000, type: "meditation" });
  await mood.create({ level: 2 });
  expect(await mood.list()).toHaveLength(2);
  expect(await exportPersonalData(db)).toContain("Rain all day");
  await db.closeAsync();
});
