/** Opens the platform's SQLite. Web resolves `openSqlite.web.ts` instead. */
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";

export async function openSqlite(name: string): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(name);
  // Overwrites what is deleted, instead of only marking the space as free.
  await db.execAsync("PRAGMA secure_delete = ON");
  return db;
}

/** Browsers download their database engine; here it is part of the app. */
export function startEngineDownload(): void {}
