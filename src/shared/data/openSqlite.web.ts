/** Opens SQLite in the browser: sql.js in memory, saved to IndexedDB. */
import type { SQLiteDatabase } from "expo-sqlite";
import initSqlJs from "sql.js/dist/sql-wasm-browser.js";

import { openWebDatabase } from "./webDatabase";

/** Metro turns the `.wasm` import into the URL it is served from. */
const wasmUrl: string = require("sql.js/dist/sql-wasm-browser.wasm");

export async function openSqlite(name: string): Promise<SQLiteDatabase> {
  const sql = await initSqlJs({ locateFile: () => wasmUrl });
  // Only the methods in `WebDatabase` are used by this app's data layer.
  return (await openWebDatabase(sql, name)) as unknown as SQLiteDatabase;
}
