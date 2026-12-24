/** Taking everything along, and leaving nothing behind. */
import { closeDatabase, openDatabase } from "./db";
import { erasePersonalData, exportPersonalData } from "./personalData";

afterEach(() => closeDatabase());

async function filled() {
  const db = await openDatabase("personal.db");
  await db.runAsync("INSERT INTO settings (key, value, updated_at) VALUES ('profile.name', 'Sam', 1)");
  await db.runAsync("INSERT INTO settings (key, value, updated_at) VALUES ('lock', '{\"hash\":\"abc\"}', 1)");
  await db.runAsync("INSERT INTO settings (key, value, updated_at) VALUES ('lock.attempts', '{}', 1)");
  return db;
}

it("leaves the PIN out of the file someone may pass on", async () => {
  const file = JSON.parse(await exportPersonalData(await filled())) as { settings: { key: string }[] };
  expect(file.settings.map(({ key }) => key)).toEqual(["profile.name"]);
});

it("erases every table", async () => {
  const db = await filled();
  await erasePersonalData(db);
  expect(await db.getAllAsync("SELECT * FROM settings")).toEqual([]);
});

/** A row in every table there is, written directly. */
async function everywhere() {
  const db = await openDatabase("personal.db");
  const tables = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  );
  for (const { name } of tables) {
    const columns = await db.getAllAsync<{ name: string; type: string }>(`PRAGMA table_info(${name})`);
    await db.runAsync(
      `INSERT INTO ${name} (${columns.map((column) => column.name).join(", ")})
         VALUES (${columns.map(() => "?").join(", ")})`,
      columns.map((column) => (column.type === "INTEGER" ? 1 : `in ${name}`)),
    );
  }
  return { db, names: tables.map(({ name }) => name) };
}

it("takes every table along that has something in it, but its own bookkeeping", async () => {
  const { db, names } = await everywhere();
  const file = JSON.parse(await exportPersonalData(db)) as Record<string, unknown[]>;
  expect(names.filter((name) => !file[name]?.length)).toEqual(["sync_queue"]);
});

it("erases every table, the bookkeeping too", async () => {
  const { db, names } = await everywhere();
  await erasePersonalData(db);
  for (const name of names) {
    expect([name, await db.getAllAsync(`SELECT * FROM ${name}`)]).toEqual([name, []]);
  }
});
