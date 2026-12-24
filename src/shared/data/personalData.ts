/** Everything a person has saved, to take away or to erase. */
import type { SQLiteDatabase } from "expo-sqlite";

import { logSilentFailure } from "../utils/logSilentFailure";
import type { WebDatabase } from "./webDatabase";

/** What people wrote or logged. Bookkeeping such as the sync queue is left out. */
const EXPORTED_TABLES = [
  "mood_entries",
  "journal_entries",
  "sleep_entries",
  "mindful_sessions",
  "thought_records",
  "inbox_items",
  "chat_conversations",
  "chat_messages",
  "settings",
] as const;

/** The PIN is no use to anyone but someone who wants to guess it. */
const PRIVATE_SETTINGS = /^lock(\.|$)/;

const BOOKKEEPING_COLUMNS = ["sync_status", "remote_id"];

async function tableNames(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  );
  return rows.map(({ name }) => name);
}

/** All of it as readable JSON. */
export async function exportPersonalData(db: SQLiteDatabase): Promise<string> {
  const existing = new Set(await tableNames(db));
  const data: Record<string, unknown[]> = {};
  for (const table of EXPORTED_TABLES) {
    if (!existing.has(table)) continue;
    const rows = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table}`);
    const shown =
      table === "settings" ? rows.filter(({ key }) => !PRIVATE_SETTINGS.test(String(key))) : rows;
    data[table] = shown.map((row) =>
      Object.fromEntries(
        Object.entries(row).filter(([column]) => !BOOKKEEPING_COLUMNS.includes(column)),
      ),
    );
  }
  return JSON.stringify(
    { app: "Solace", exportedAt: new Date().toISOString(), ...data },
    null,
    2,
  );
}

/** Erases every row of every table, all or nothing. */
export async function erasePersonalData(db: SQLiteDatabase): Promise<void> {
  const tables = await tableNames(db);
  await db.withTransactionAsync(async () => {
    for (const table of tables) await db.runAsync(`DELETE FROM ${table}`);
  });
  // Browsers keep a second copy, and a damaged file if there was one.
  await (db as Partial<Pick<WebDatabase, "eraseCopiesAsync">>).eraseCopiesAsync?.();
  // Makes the file small again. What was deleted is overwritten already
  // (`secure_delete`), so a full device must not turn this into "nothing was
  // erased".
  try {
    await db.execAsync("VACUUM");
  } catch (error) {
    logSilentFailure("erase.vacuum", error);
  }
}
