/**
 * `expo-sqlite` for tests: the real SQLite, in memory.
 *
 * It used to be a hand-written imitation that knew some statements and got
 * others wrong. This is the same engine the web app uses (sql.js), so a query
 * that passes here works. What was in a database is there again when the same
 * name is opened later in the same test.
 */
const fs = require("fs");
const util = require("util");

let engine;
const files = new Map();

function loadEngine() {
  if (engine) return engine;
  // Expo's TextDecoder cannot read names out of WebAssembly memory.
  const original = globalThis.TextDecoder;
  globalThis.TextDecoder = util.TextDecoder;
  const binary = fs.readFileSync(require.resolve("sql.js/dist/sql-wasm.wasm"));
  engine = require("sql.js")({
    // At once instead of in the background, so that fake timers cannot stall it.
    instantiateWasm(imports, done) {
      const instance = new WebAssembly.Instance(new WebAssembly.Module(binary), imports);
      done(instance);
      return instance.exports;
    },
  }).finally(() => {
    globalThis.TextDecoder = original;
  });
  return engine;
}

const toSqlValue = (value) => {
  if (value === undefined) return null;
  return typeof value === "boolean" ? Number(value) : value;
};
const toParams = (rest) =>
  (rest.length === 1 && Array.isArray(rest[0]) ? rest[0] : rest).map(toSqlValue);

async function openDatabaseAsync(name) {
  const sql = await loadEngine();
  const db = new sql.Database(files.get(name));

  const select = (source, params) => {
    const statement = db.prepare(source);
    try {
      statement.bind(params);
      const rows = [];
      while (statement.step()) rows.push(statement.getAsObject());
      return rows;
    } finally {
      statement.free();
    }
  };

  return {
    async closeAsync() {
      files.set(name, db.export());
      db.close();
    },
    async execAsync(source) {
      db.exec(source);
    },
    async getAllAsync(source, ...rest) {
      return select(source, toParams(rest));
    },
    async getFirstAsync(source, ...rest) {
      return select(source, toParams(rest))[0] ?? null;
    },
    async runAsync(source, ...rest) {
      db.run(source, toParams(rest));
      const changes = db.getRowsModified();
      const [{ id }] = select("SELECT last_insert_rowid() AS id", []);
      return { changes, lastInsertRowId: id };
    },
    async withTransactionAsync(work) {
      db.run("BEGIN");
      try {
        await work();
        db.run("COMMIT");
      } catch (error) {
        db.run("ROLLBACK");
        throw error;
      }
    },
  };
}

module.exports = { forgetAll: () => files.clear(), openDatabaseAsync };
