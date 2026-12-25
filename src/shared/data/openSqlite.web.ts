/** Opens SQLite in the browser: sql.js in memory, saved to IndexedDB. */
import type { SQLiteDatabase } from "expo-sqlite";
import initSqlJs from "sql.js/dist/sql-wasm-browser.js";

import { openWebDatabase } from "./webDatabase";

/** Enough for a very slow connection: it is a third of a megabyte. */
const DOWNLOAD_LIMIT_MS = 45_000;

/** Metro turns the `.wasm` import into the URL it is served from. */
const wasmUrl: string = require("sql.js/dist/sql-wasm-browser.wasm");

let engine: Promise<ArrayBuffer> | undefined;

/**
 * sql.js remembers a failed download for as long as the page is open, and then
 * no "Try again" could help. So it gets the file, and not its address.
 */
async function downloadEngine(): Promise<ArrayBuffer> {
  // Before the fonts, which the app can do without for a moment.
  // A connection can stop without ending. Then "Try again" has to come up.
  const giveUp = new AbortController();
  const limit = setTimeout(() => giveUp.abort(), DOWNLOAD_LIMIT_MS);
  try {
    const response = await fetch(wasmUrl, { priority: "high", signal: giveUp.signal });
    if (!response.ok) throw new Error(`The database engine did not load (${response.status})`);
    return await response.arrayBuffer();
  } finally {
    clearTimeout(limit);
  }
}

/**
 * Downloaded once, and asked for when the app starts: the diary is opened only
 * after the fonts have had their time, a second and a half later on a slow line.
 */
export function startEngineDownload(): Promise<ArrayBuffer> {
  if (!engine) {
    engine = downloadEngine();
    // Whoever opens the diary hears of a failure, and may try again.
    engine.catch(() => {
      engine = undefined;
    });
  }
  return engine;
}

export async function openSqlite(name: string): Promise<SQLiteDatabase> {
  const sql = await initSqlJs({ wasmBinary: await startEngineDownload() });
  // Only the methods in `WebDatabase` are used by this app's data layer.
  return (await openWebDatabase(sql, name)) as unknown as SQLiteDatabase;
}
