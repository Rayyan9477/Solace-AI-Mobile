/** Opens the platform's SQLite. Web resolves `openSqlite.web.ts` instead. */
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";

export function openSqlite(name: string): Promise<SQLiteDatabase> {
  return openDatabaseAsync(name);
}
