/** After a year of use every page still shows, and soon. */
import type { Page } from "@playwright/test";
import type { SQLiteDatabase } from "expo-sqlite";

import { MIGRATIONS } from "../../src/shared/data/migrations";
import { expect, test } from "./app";

/** What is used here of sql.js, which has no types. */
interface File {
  exec(statement: string): { values: unknown[][] }[];
  run(statement: string, params: unknown[]): void;
  export(): Uint8Array;
}

/** The database file of someone who used the app every day, ending today. */
async function yearOfUse(): Promise<string> {
  const sql = await require("sql.js")();
  const db: File = new sql.Database();
  const migrating = {
    execAsync: async (statement: string) => void db.exec(statement),
    getAllAsync: async (statement: string) =>
      (db.exec(statement)[0]?.values ?? []).map((row) => ({ name: row[1] })),
  } as unknown as SQLiteDatabase;
  for (const migration of MIGRATIONS) {
    if (migration.apply) await migration.apply(migrating);
    else db.exec(migration.up);
    db.exec(`PRAGMA user_version = ${migration.version}`);
  }
  const now = Date.now();
  for (let back = 0; back < 365; back += 1) {
    const day = new Date();
    day.setDate(day.getDate() - back);
    day.setHours(12, 0, 0, 0);
    // Today's was made a moment ago, whatever the time is.
    const at = back === 0 ? now - 1000 : day.getTime();
    const date = [day.getFullYear(), day.getMonth() + 1, day.getDate()]
      .map((part) => String(part).padStart(2, "0"))
      .join("-");
    db.run(
      "INSERT INTO mood_entries (id, level, created_at, updated_at) VALUES (?, ?, ?, ?)",
      [`m${back}`, (back % 5) + 1, at, at],
    );
    if (back < 200) {
      db.run(
        "INSERT INTO journal_entries (id, title, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        [`j${back}`, `Day ${back}`, "A long walk, and the usual evening. ".repeat(20), at, at],
      );
    }
    if (back < 300) {
      db.run(
        "INSERT INTO sleep_entries (id, bedtime, woke_up, date, updated_at) VALUES (?, ?, ?, ?, ?)",
        [`s${back}`, at - 13 * 3_600_000, at - 5 * 3_600_000, date, at],
      );
    }
  }
  return Buffer.from(db.export()).toString("base64");
}

/** Puts the file where the app keeps it, before the app has run. */
async function keep(page: Page, file: string): Promise<void> {
  await page.goto("/manifest.json");
  await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    await new Promise<void>((done, fail) => {
      const request = indexedDB.open("solace-storage", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("databases");
      request.onerror = () => fail(request.error);
      request.onsuccess = () => {
        const transaction = request.result.transaction("databases", "readwrite");
        transaction.objectStore("databases").put({ bytes, revision: 1 }, "solace.db");
        transaction.oncomplete = () => {
          request.result.close();
          done();
        };
      };
    });
  }, file);
}

const SOON = { timeout: 5_000 };

test("home, mood, journal and sleep show within a few seconds after a year", async ({
  app, page,
}) => {
  await keep(page, await yearOfUse());

  await app.openSignedIn("/home");
  await expect(app.$("streak-value")).toContainText("365", SOON);
  await page.goto("/mood");
  await expect(app.$("weekly-bar-chart")).toBeVisible(SOON);
  await expect(app.$("mood-hero-label")).toHaveText("Struggling", SOON);
  await page.goto("/mood/calendar");
  await expect(app.$("month-summary-title")).toBeVisible(SOON);
  await page.goto("/journal");
  await expect(app.$("journal-header-subtitle")).toContainText("200 entries", SOON);
  await expect(app.$("streak-subline")).toContainText("200-day", SOON);
  await expect(app.$("entry-j0")).toBeVisible(SOON);
  await page.goto("/sleep");
  await expect(app.$("duration-display")).toBeVisible(SOON);
  await expect(app.$("weekly-history-card")).toBeVisible(SOON);
  await page.goto("/sleep/insights");
  await expect(app.$("nights-logged")).toContainText("7 nights", SOON);
});
