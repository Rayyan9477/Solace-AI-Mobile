/**
 * What was being written when the app went away: one draft per new or changed
 * entry, beside the settings and so in the same file as the diary itself.
 */
import type { SQLiteDatabase } from "expo-sqlite";

export type DraftKind = "journal" | "thought";

export interface DraftRepository {
  /** Whatever was kept. Check it: an older version of the app may have written it. */
  read(kind: DraftKind, id?: string): Promise<unknown>;
  /** Overwrites the one before. `null` forgets it. */
  keep(kind: DraftKind, draft: object | null, id?: string): Promise<void>;
}

export const draftKey = (kind: DraftKind, id = "new"): string => `draft.${kind}/${id}`;

export function createSqliteDraftRepository(db: SQLiteDatabase): DraftRepository {
  return {
    async read(kind, id) {
      const row = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM settings WHERE key = ?",
        [draftKey(kind, id)],
      );
      try {
        return row ? (JSON.parse(row.value) as unknown) : null;
      } catch {
        return null;
      }
    },
    async keep(kind, draft, id) {
      const key = draftKey(kind, id);
      if (!draft) {
        await db.runAsync("DELETE FROM settings WHERE key = ?", [key]);
        return;
      }
      await db.runAsync(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, JSON.stringify(draft), Date.now()],
      );
    },
  };
}
