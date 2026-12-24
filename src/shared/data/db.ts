/**
 * SQLite database singleton + migration runner.
 *
 * @description Thin wrapper around `expo-sqlite` v16's async API. Owns a
 *   process-wide singleton handle to `solace.db` and runs versioned migrations
 *   on first open.
 *
 *   Browsers get the same SQL and migrations through sql.js and IndexedDB; see
 *   `openSqlite.web.ts`.
 *
 * @module shared/data
 */

import { Platform } from "react-native";
import type { SQLiteDatabase } from "expo-sqlite";

import { LATEST_VERSION, MIGRATIONS } from "./migrations";
import { openSqlite } from "./openSqlite";

/** Default database filename. Exported for tests that want to override. */
export const DEFAULT_DB_NAME = "solace.db";

/** Cached singleton. `null` until {@link openDatabase} succeeds. */
let cached: SQLiteDatabase | null = null;
let cachedName: string | null = null;
/** Opening and closing, one after the other. */
let last: Promise<unknown> = Promise.resolve();

function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const result = last.then(work);
  last = result.catch(() => undefined);
  return result;
}

/**
 * Open (or return the cached) SQLite database handle. Idempotent: whoever asks
 * for the same one gets the same handle.
 *
 * Asking for a different name closes the current database first. Each account
 * has its own, so handing back a cached handle regardless of the name would
 * show one person another's journal. The last one asked for stays open, however
 * quickly the requests follow each other.
 *
 * @param name - database filename
 */
export function openDatabase(name: string = DEFAULT_DB_NAME): Promise<SQLiteDatabase> {
  return inOrder(async () => {
    if (cached && cachedName === name) return cached;
    await closeNow();
    const db = await openSqlite(name);
    await runMigrations(db);
    cached = db;
    cachedName = name;
    return db;
  });
}

/**
 * Return the cached database handle. Throws if {@link openDatabase} has not
 * been awaited yet — call sites should always go through the
 * RepositoryProvider, which guarantees ordering.
 */
export function getDatabase(): SQLiteDatabase {
  if (!cached) {
    throw new Error(
      "Database not opened. Call openDatabase() before getDatabase().",
    );
  }
  return cached;
}

/**
 * Close and clear the cached handle. Primarily for tests; production code
 * leaves the connection open for the lifetime of the app.
 */
export const closeDatabase = (): Promise<void> => inOrder(closeNow);

async function closeNow(): Promise<void> {
  const db = cached;
  cached = null;
  cachedName = null;
  if (db && typeof db.closeAsync === "function") {
    try {
      await db.closeAsync();
    } catch {
      // Already closed or shutting down — fine to ignore.
    }
  }
}

/**
 * Read the current `PRAGMA user_version` value. Returns 0 for a fresh DB.
 */
export async function getSchemaVersion(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  if (!row) return 0;
  const value = row.user_version;
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * Apply any pending migrations. Steps from the current `user_version` up to
 * {@link LATEST_VERSION}, running each migration's `up` script inside a
 * transaction and bumping the pragma at the end of each step.
 *
 * Idempotent — calling it twice is a no-op once the DB is current.
 */
export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  const current = await getSchemaVersion(db);
  if (current >= LATEST_VERSION) {
    return;
  }
  const pending = MIGRATIONS.filter((m) => m.version > current).sort(
    (a, b) => a.version - b.version,
  );
  for (const migration of pending) {
    await db.withTransactionAsync(async () => {
      if (typeof migration.apply === "function") {
        // Imperative applier — used when the migration contains a
        // non-idempotent statement (e.g. ALTER TABLE ADD COLUMN) and needs
        // an existence check before executing.
        await migration.apply(db);
      } else {
        await db.execAsync(migration.up);
      }
    });
    // `PRAGMA user_version = N` is metadata, not a transactional statement.
    // SQLite silently ignores PRAGMA writes inside `BEGIN/COMMIT`, which on
    // the web `wa-sqlite` worker would leave `user_version` at 0 forever and
    // cause every subsequent boot to re-run all migrations. Bump the version
    // OUTSIDE the transaction so it persists on both native and web. PRAGMA
    // does not accept bind params; the version is a trusted integer from our
    // own registry so string interpolation is safe.
    await db.execAsync(`PRAGMA user_version = ${migration.version}`);
  }
}

/**
 * True when running on the web target — useful for callers that want to opt
 * into a different storage strategy. Currently unused (the SQLite shim works
 * on web), but exported so future callers don't have to import RN themselves.
 */
export function isWebPlatform(): boolean {
  return Platform.OS === "web";
}
