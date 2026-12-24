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
