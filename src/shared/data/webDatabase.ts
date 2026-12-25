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
 *   A file can still be damaged, by the browser or by a fault of ours. So there
 *   is a second copy, taken once a day from a file that was found sound. What
 *   is deleted or changed leaves the copy in the same moment.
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
  /** The file was damaged. Known until {@link forgetDamagedAsync}. */
  readonly recovery: Recovery | null;
  forgetDamagedAsync(): Promise<void>;
  /** Everything kept beside the database itself. Part of erasing it. */
  eraseCopiesAsync(): Promise<void>;
}

export interface Recovery {
  /** When the copy was taken that is in use now. Null: there was none, and the database is empty. */
  readonly from: number | null;
  /** The damaged file, in case somebody can still read it. */
  readonly damaged: Uint8Array;
}

/** What is stored: the database file and a counter to spot other tabs' writes. */
interface SavedFile {
  readonly bytes: Uint8Array;
  readonly revision: number;
  /** Of the copy, and of the one put in place of a damaged file. */
  readonly copiedAt?: number | null;
}

const copyOf = (name: string): string => `${name}#copy`;
/** Beside the copy, so that its age can be told without reading it. */
const copyDateOf = (name: string): string => `${name}#copied-at`;
const damagedOf = (name: string): string => `${name}#damaged`;
const COPY_AGE_MS = 20 * 60 * 60 * 1000;
/**
 * Then the old words must not live on in the copy. `INSERT OR REPLACE` does not
 * count: that is an entry being typed, every two seconds. Its row is deleted in
 * the end, and that counts.
 */
const REMOVES = /^\s*(DELETE|UPDATE|DROP|VACUUM)\b|\bDO UPDATE\b/i;

const IDB_NAME = "solace-storage";
const STORE = "databases";

/** Matches no saved file, so the next operation reloads. */
const UNKNOWN_REVISION = -1;

/** Then something else holds the storage, and saying so beats waiting on. */
const PATIENCE_MS = 10_000;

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

  /** Null when it is damaged. */
  const loadSound = (file: SavedFile | undefined): SqlJsDatabase | null => {
    if (!file || file.bytes.length === 0) return null;
    let loaded: SqlJsDatabase | undefined;
    try {
      loaded = load(file.bytes);
      const check = loaded.prepare("PRAGMA quick_check(1)");
      const isSound = check.step() && check.getAsObject().quick_check === "ok";
      check.free();
      if (isSound) return loaded;
    } catch {
      // "File is not a database", or worse.
    }
    try {
      loaded?.close();
    } catch {
      // Nothing to close.
    }
    return null;
  };

  let db: SqlJsDatabase;
  let revision = 0;
  let inTransaction = false;
  let isRemoving = false;

  for (;;) {
    const saved = await files.get(name);
    if (!saved) {
      db = load(null);
      break;
    }
    const sound = loadSound(saved);
    if (sound) {
      db = sound;
      revision = saved.revision;
      break;
    }
    const copy = await files.get(copyOf(name));
    const older = loadSound(copy);
    db = older ?? load(null);
    const isReplaced = await files.replaceDamaged(name, saved, {
      bytes: db.export(),
      copiedAt: older ? (copy?.copiedAt ?? null) : null,
      revision: saved.revision + 1,
    });
    if (isReplaced) {
      revision = saved.revision + 1;
      break;
    }
    // Another tab did it first.
    db.close();
  }
  const damaged = await files.get(damagedOf(name));
  let recovery: Recovery | null = damaged
    ? { damaged: damaged.bytes, from: damaged.copiedAt ?? null }
    : null;

  const refresh = async (): Promise<void> => {
    const saved = await files.get(name);
    if ((saved?.revision ?? 0) === revision) return;
    db.close();
    db = load(saved?.bytes ?? null);
    revision = saved?.revision ?? 0;
  };

  /** False when another tab saved since this one last read the file. */
  const save = async (): Promise<boolean> => {
    const file = { bytes: db.export(), revision: revision + 1 };
    let saved: boolean;
    try {
      saved = await files.replace(name, revision, file, isRemoving ? "renew" : undefined);
    } catch (error) {
      if (!isRemoving) throw error;
      // No room for both. Deleting has to work on a full device all the more.
      saved = await files.replace(name, revision, file, "drop");
    }
    if (saved) {
      revision += 1;
      isRemoving = false;
    }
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

  // Not waited for: nothing depends on it, and a full device may refuse it.
  void inOrder(() => files.refreshCopy(name, revision)).catch(() => undefined);

  return {
    get recovery() {
      return recovery;
    },
    forgetDamagedAsync: () =>
      inOrder(async () => {
        await files.remove([damagedOf(name)]);
        recovery = null;
      }),
    eraseCopiesAsync: () =>
      inOrder(async () => {
        await files.remove([copyOf(name), copyDateOf(name), damagedOf(name)]);
        recovery = null;
      }),

    execAsync: (statement) =>
      write(() => {
        isRemoving ||= REMOVES.test(statement);
        db.run(statement);
      }),

    runAsync: (statement, params = []) =>
      write(() => {
        db.run(statement, params.map(toSqlValue));
        const changes = db.getRowsModified();
        isRemoving ||= REMOVES.test(statement) && changes > 0;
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
  /**
   * Save, but only over `expected`. Resolves to whether it was saved.
   * @param copy - the copy, if there is one, becomes the same or goes too
   */
  replace(name: string, expected: number, file: SavedFile, copy?: "renew" | "drop"): Promise<boolean>;
  /** Like {@link replace}, and puts the damaged file aside. */
  replaceDamaged(name: string, damaged: SavedFile, file: SavedFile): Promise<boolean>;
  /** Copies the file if it is still `expected` and the copy is older than a day. */
  refreshCopy(name: string, expected: number): Promise<void>;
  remove(keys: readonly string[]): Promise<void>;
  close(): void;
}

/**
 * Ends what is under way when its page is left.
 *
 * Safari freezes a page someone leaves, to have it ready for "back". A
 * transaction that was open at that moment never ends, and every page opened
 * after it waits for it: the app can read nothing until the browser restarts.
 */
function createPageGuard(): {
  /** Resolves at once, or when the page is back. */
  whenShown: () => Promise<void>;
  /** @returns whether it was ended because the page was left */
  watch: (transaction: IDBTransaction) => () => boolean;
  stop: () => void;
} {
  const open = new Set<IDBTransaction>();
  const ended = new WeakSet<IDBTransaction>();
  let shown: Promise<void> = Promise.resolve();
  let show: (() => void) | null = null;

  // Other browsers end a page properly, and let what it was saving finish.
  const freezesPages =
    typeof navigator !== "undefined" && /^Apple/.test(navigator.vendor ?? "");

  const leave = (): void => {
    if (!show) {
      shown = new Promise((resolve) => {
        show = resolve;
      });
    }
    for (const transaction of freezesPages ? open : []) {
      try {
        // Not `commit()`, even when nothing is missing any more: measured in
        // WebKit, that one still blocks others now and then.
        transaction.abort();
        ended.add(transaction);
      } catch {
        // It has just finished.
      }
    }
  };
  const comeBack = (): void => {
    show?.();
    show = null;
  };
  // Not there in tests.
  const page = typeof window === "undefined" ? undefined : window;
  page?.addEventListener?.("pagehide", leave);
  page?.addEventListener?.("pageshow", comeBack);

  return {
    stop: () => {
      page?.removeEventListener?.("pagehide", leave);
      page?.removeEventListener?.("pageshow", comeBack);
    },
    watch: (transaction) => {
      open.add(transaction);
      // A transaction that is still waiting for its turn can be taken back.
      const limit = setTimeout(() => {
        try {
          transaction.abort();
        } catch {
          // It ended in this very moment.
        }
      }, PATIENCE_MS);
      const forget = (): void => {
        clearTimeout(limit);
        open.delete(transaction);
      };
      transaction.addEventListener("complete", forget);
      transaction.addEventListener("abort", forget);
      return () => ended.has(transaction);
    },
    whenShown: () => shown,
  };
}

type PageGuard = ReturnType<typeof createPageGuard>;

async function openStorage(page: PageGuard): Promise<IDBDatabase> {
  await page.whenShown();
  return new Promise((done, fail) => {
    const request = indexedDB.open(IDB_NAME, 1);
    let wasLeft = (): boolean => false;
    let isLate = false;
    const limit = setTimeout(() => {
      isLate = true;
      fail(new Error("Could not open the storage in time"));
    }, PATIENCE_MS);
    request.onupgradeneeded = () => {
      if (request.transaction) wasLeft = page.watch(request.transaction);
      request.result.createObjectStore(STORE);
    };
    request.onerror = () => {
      clearTimeout(limit);
      if (wasLeft()) openStorage(page).then(done, fail);
      else fail(request.error);
    };
    request.onsuccess = () => {
      clearTimeout(limit);
      if (isLate) request.result.close();
      else done(request.result);
    };
  });
}

async function openFileStore(): Promise<FileStore> {
  const page = createPageGuard();
  let idb: IDBDatabase;
  try {
    idb = await openStorage(page);
  } catch (error) {
    page.stop();
    throw error;
  }

  /**
   * Safari closes it under pages left in the background: then it opens anew,
   * once. Not a promise of a transaction: one that is waited for has ended.
   */
  const begin = async (
    mode: IDBTransactionMode,
    use: (transaction: IDBTransaction) => void,
  ): Promise<void> => {
    await page.whenShown();
    let transaction: IDBTransaction;
    try {
      transaction = idb.transaction(STORE, mode);
    } catch {
      idb.close();
      idb = await openStorage(page);
      transaction = idb.transaction(STORE, mode);
    }
    use(transaction);
  };

      const get = async (name: string): Promise<SavedFile | undefined> => {
        return new Promise((done, fail) => {
          begin("readonly", (transaction) => {
            const wasLeft = page.watch(transaction);
            const read = transaction.objectStore(STORE).get(name);
            read.onsuccess = () => done(read.result as SavedFile | undefined);
            transaction.onabort = () => {
              if (wasLeft()) get(name).then(done, fail);
              else fail(read.error ?? new Error("Could not read"));
            };
          }).catch(fail);
        });
      };

      /** `also` runs in the same transaction, so both are there or neither. */
      const change = async (
        name: string,
        expected: number,
        also: (store: IDBObjectStore, found: SavedFile | undefined) => void,
      ): Promise<boolean> => {
        return new Promise((done, fail) => {
          // One transaction, so nothing can be saved between check and write.
          begin("readwrite", (transaction) => {
            const wasLeft = page.watch(transaction);
            const store = transaction.objectStore(STORE);
            let saved = false;
            const current = store.get(name);
            current.onsuccess = () => {
              const found = current.result as SavedFile | undefined;
              if ((found?.revision ?? 0) !== expected) return;
              also(store, found);
              saved = true;
            };
            // `oncomplete`, not the request's success: only then is it on disk.
            transaction.oncomplete = () => done(saved);
            // `error` is null when the browser gives no reason.
            transaction.onabort = () => {
              // Not saved, but not refused either: it is done again.
              if (wasLeft()) done(false);
              else fail(transaction.error ?? new Error("Could not save"));
            };
          }).catch(fail);
        });
      };

  return {
    close: () => {
      page.stop();
      idb.close();
    },
    get,
    refreshCopy: async (name, expected) => {
      await change(name, expected, (store, found) => {
        if (!found) return;
        const date = store.get(copyDateOf(name));
        date.onsuccess = () => {
          const copiedAt = Date.now();
          // A clock that was wrong once must not stop the copies.
          if (Math.abs(copiedAt - Number(date.result ?? 0)) < COPY_AGE_MS) return;
          store.put({ ...found, copiedAt }, copyOf(name));
          store.put(copiedAt, copyDateOf(name));
        };
      });
    },
    remove: (keys) =>
      new Promise((done, fail) => {
        begin("readwrite", (transaction) => {
          page.watch(transaction);
          const store = transaction.objectStore(STORE);
          keys.forEach((key) => store.delete(key));
          transaction.oncomplete = () => done();
          transaction.onabort = () => fail(transaction.error ?? new Error("Could not erase"));
        }).catch(fail);
      }),
    replace: (name, expected, file, copy) =>
      change(name, expected, (store) => {
        if (copy === "drop") {
          store.delete(copyOf(name));
          store.delete(copyDateOf(name));
        } else if (copy === "renew") {
          const found = store.getKey(copyOf(name));
          found.onsuccess = () => {
            if (found.result === undefined) return;
            const copiedAt = Date.now();
            store.put({ ...file, copiedAt }, copyOf(name));
            store.put(copiedAt, copyDateOf(name));
          };
        }
        store.put(file, name);
      }),
    replaceDamaged: (name, damaged, file) =>
      change(name, damaged.revision, (store) => {
        store.put({ ...damaged, copiedAt: file.copiedAt ?? null }, damagedOf(name));
        store.put({ bytes: file.bytes, revision: file.revision }, name);
      }),
  };
}
