/** Saved CBT thought records. */
import type { SQLiteDatabase } from "expo-sqlite";

import { generateId } from "../ids";
import { draftKey } from "./DraftRepository";

export interface ThoughtRecordContent {
  readonly situation: string;
  readonly thought: string;
  readonly distortions: readonly string[];
  readonly emotion: string;
  readonly reframe: string;
  readonly action: string;
}

export interface ThoughtRecord extends ThoughtRecordContent {
  readonly id: string;
  readonly createdAt: number;
}

export interface ThoughtRecordRepository {
  /** Newest first. */
  list(): Promise<ThoughtRecord[]>;
  byId(id: string): Promise<ThoughtRecord | null>;
  /** Creates a record, or replaces the content of the one with this id. */
  save(content: ThoughtRecordContent, id?: string): Promise<ThoughtRecord>;
  delete(id: string): Promise<void>;
}

interface Row extends Omit<ThoughtRecordContent, "distortions"> {
  readonly id: string;
  readonly distortions: string;
  readonly created_at: number;
}

const fromRow = ({ created_at, distortions, ...row }: Row): ThoughtRecord => ({
  action: row.action,
  createdAt: created_at,
  distortions: JSON.parse(distortions) as string[],
  emotion: row.emotion,
  id: row.id,
  reframe: row.reframe,
  situation: row.situation,
  thought: row.thought,
});

export function createSqliteThoughtRecordRepository(
  db: SQLiteDatabase,
): ThoughtRecordRepository {
  const byId = async (id: string): Promise<ThoughtRecord | null> => {
    const row = await db.getFirstAsync<Row>(
      "SELECT * FROM thought_records WHERE id = ?",
      [id],
    );
    return row ? fromRow(row) : null;
  };

  return {
    byId,
    async list() {
      const rows = await db.getAllAsync<Row>(
        "SELECT * FROM thought_records ORDER BY created_at DESC",
      );
      return rows.map(fromRow);
    },
    async save(content, existingId) {
      const now = Date.now();
      const values = [
        content.situation,
        content.thought,
        JSON.stringify(content.distortions),
        content.emotion,
        content.reframe,
        content.action,
        now,
      ];
      const existing = existingId ? await byId(existingId) : null;
      if (existing) {
        await db.runAsync(
          `UPDATE thought_records SET situation = ?, thought = ?, distortions = ?,
             emotion = ?, reframe = ?, action = ?, updated_at = ? WHERE id = ?`,
          [...values, existing.id],
        );
        return { ...content, createdAt: existing.createdAt, id: existing.id };
      }
      const id = generateId();
      await db.runAsync(
        `INSERT INTO thought_records
           (situation, thought, distortions, emotion, reframe, action, updated_at, id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...values, id, now],
      );
      return { ...content, createdAt: now, id };
    },
    async delete(id) {
      await db.runAsync("DELETE FROM thought_records WHERE id = ?", [id]);
      await db.runAsync("DELETE FROM settings WHERE key = ?", [draftKey("thought", id)]);
    },
  };
}
