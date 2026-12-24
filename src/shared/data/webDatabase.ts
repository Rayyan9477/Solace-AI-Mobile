/**
 * The part of expo-sqlite's async API this app uses, for browsers.
 *
 * @description The database runs in memory (sql.js) and the whole file is
 *   saved to IndexedDB after every write. It is a personal diary, so the file
 *   stays small and this keeps the same SQL, migrations and repositories on
 *   web and on phones.
 *
 *   Two things make it safe rather than merely working:
 *
 *   - A write only resolves once it is on disk. If saving fails (private
 *     window, full disk) it rejects, and the unsaved change is dropped, so
 *     what the screen shows never differs from what will be there tomorrow.
 *   - Two tabs share one file. A save only goes through if the file is still
 *     the one this tab last read; if another tab got there first, this tab
 *     reloads and applies its change again. Otherwise the last tab to save
 *     would silently erase the other's entries.
 *
 * @module shared/data
 */

export type SqlValue = string | number | null | Uint8Array;

/** The slice of a sql.js `Database` used here. */
interface SqlJsDatabase {
  run(sql: string, params?: SqlValue[]): unknown;
  prepare(sql: string): {
    bind(params?: SqlValue[]): boolean;
    step(): boolean;
    getAsObject(): Record<string, SqlValue>;
    free(): boolean;
  };
  export(): Uint8Array;
  getRowsModified(): number;
  close(): void;
}

export interface SqlJsModule {
  Database: new (data?: Uint8Array | null) => SqlJsDatabase;
}

export interface WebDatabase {
  execAsync(sql: string): Promise<void>;
  runAsync(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ changes: number; lastInsertRowId: number }>;
  getAllAsync<T>(sql: string, params?: readonly unknown[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: readonly unknown[]): Promise<T | null>;
  withTransactionAsync(work: () => Promise<void>): Promise<void>;
  closeAsync(): Promise<void>;
}

/** What is stored: the database file and a counter to spot other tabs' writes. */
interface SavedFile {
  readonly bytes: Uint8Array;
  readonly revision: number;
}

const IDB_NAME = "solace-storage";
const STORE = "databases";

/** Matches no saved file, so the next operation reloads. */
const UNKNOWN_REVISION = -1;

export async function openWebDatabase(
  sql: SqlJsModule,
  name: string,
): Promise<WebDatabase> {
  const files = await openFileStore();
  const inOrder = createQueue();

  const load = (bytes: Uint8Array | null): SqlJsDatabase => {
    const loaded = new sql.Database(bytes);
    // Overwrites what is deleted, instead of only marking the space as free.
    loaded.run("PRAGMA secure_delete = ON");
    return loaded;
  };

  let db = load(null);
  let revision = 0;
  let inTransaction = false;

  const refresh = async (): Promise<void> => {
    const saved = await files.get(name);
    if ((saved?.revision ?? 0) === revision) return;
    db.close();
    db = load(saved?.bytes ?? null);
    revision = saved?.revision ?? 0;
  };

  /** False when another tab saved since this one last read the file. */
  const save = async (): Promise<boolean> => {
    const saved = await files.replace(name, revision, {
      bytes: db.export(),
      revision: revision + 1,
    });
    if (saved) revision += 1;
    return saved;
  };

  const write = async <T>(work: () => T | Promise<T>): Promise<T> => {
    // Part of a transaction, which saves once at its end.
    if (inTransaction) return work();
    return inOrder(async () => {
      for (;;) {
        await refresh();
        try {
          const result = await work();
          if (await save()) return result;
        } catch (error) {
          revision = UNKNOWN_REVISION;
          throw error;
        }
        // Forget the unsaved change, reload, and apply it to the newer file.
        revision = UNKNOWN_REVISION;
      }
    });
  };

  const read = async <T>(work: () => T): Promise<T> => {
    if (inTransaction) return work();
    return inOrder(async () => {
      await refresh();
      return work();
    });
  };

  const select = <T>(statement: string, params: readonly unknown[], limit: number): T[] => {
    const prepared = db.prepare(statement);
    try {
      prepared.bind(params.map(toSqlValue));
      const rows: T[] = [];
      while (rows.length < limit && prepared.step()) {
        rows.push(prepared.getAsObject() as T);
      }
      return rows;
    } finally {
      prepared.free();
    }
  };

  return {
    execAsync: (statement) =>
      write(() => {
        db.run(statement);
      }),

    runAsync: (statement, params = []) =>
      write(() => {
        db.run(statement, params.map(toSqlValue));
        const changes = db.getRowsModified();
        const [row] = select<{ id: number }>(
          "SELECT last_insert_rowid() AS id",
          [],
          1,
        );
        return { changes, lastInsertRowId: row?.id ?? 0 };
      }),

    getAllAsync: <T>(statement: string, params: readonly unknown[] = []) =>
      read(() => select<T>(statement, params, Infinity)),

    getFirstAsync: async <T>(
      statement: string,
      params: readonly unknown[] = [],
    ) => (await read(() => select<T>(statement, params, 1)))[0] ?? null,

    withTransactionAsync: (work) =>
      write(async () => {
        db.run("BEGIN");
        inTransaction = true;
        try {
          await work();
          db.run("COMMIT");
        } catch (error) {
          db.run("ROLLBACK");
          throw error;
        } finally {
          inTransaction = false;
        }
      }),

    closeAsync: () =>
      inOrder(async () => {
        db.close();
        files.close();
      }),
  };
}

function toSqlValue(value: unknown): SqlValue {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  throw new TypeError(`Cannot store a value of type ${typeof value}`);
}

/** One operation at a time within this tab. */
function createQueue(): <T>(work: () => Promise<T>) => Promise<T> {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const result = last.then(work);
    last = result.catch(() => undefined);
    return result;
  };
}

interface FileStore {
  get(name: string): Promise<SavedFile | undefined>;
  /** Save, but only over `expected`. Resolves to whether it was saved. */
  replace(name: string, expected: number, file: SavedFile): Promise<boolean>;
  close(): void;
}

function openFileStore(): Promise<FileStore> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const idb = request.result;
      resolve({
        get: (name) =>
          new Promise((done, fail) => {
            const read = idb.transaction(STORE).objectStore(STORE).get(name);
            read.onsuccess = () => done(read.result as SavedFile | undefined);
            read.onerror = () => fail(read.error);
          }),
        replace: (name, expected, file) =>
          new Promise((done, fail) => {
            // One transaction, so nothing can be saved between check and write.
            const transaction = idb.transaction(STORE, "readwrite");
            const store = transaction.objectStore(STORE);
            let saved = false;
            const current = store.get(name);
            current.onsuccess = () => {
              const found = current.result as SavedFile | undefined;
              if ((found?.revision ?? 0) !== expected) return;
              store.put(file, name);
              saved = true;
            };
            // `oncomplete`, not the request's success: only then is it on disk.
            transaction.oncomplete = () => done(saved);
            transaction.onerror = () => fail(transaction.error);
            // `error` is null when the browser gives no reason.
            transaction.onabort = () =>
              fail(transaction.error ?? new Error("Could not save"));
          }),
        close: () => idb.close(),
      });
    };
  });
}
