/**
 * Journal Repository.
 *
 * @description CRUD over the `journal_entries` table. Like other repos, every
 *   write flips `sync_status` to `pending` and stamps `updated_at`.
 *
 * @module shared/data/repositories
 */

import type { SQLiteDatabase } from "expo-sqlite";

import { generateId } from "../ids";
import {
  decodeStringArray,
  encodeStringArray,
  optionalNumber,
  optionalString,
} from "../serialize";
import type {
  JournalEntry,
  MoodLevel,
  NewJournalEntry,
  SyncStatus,
} from "../types";

/** Filter for {@link JournalRepository.list}. */
export interface JournalListFilter {
  /** Lower-bound (inclusive) on `createdAt`. */
  readonly fromDate?: Date;
  /** Upper-bound (exclusive) on `createdAt`. */
  readonly toDate?: Date;
  /** Plain-text search applied to `body` / `title` (case-insensitive). */
  readonly search?: string;
  /** Restrict to entries tagged with the given hashtag. */
  readonly hashtag?: string;
  /** Maximum rows returned. */
  readonly limit?: number;
}

export type JournalEntryPatch = Partial<Omit<NewJournalEntry, "title" | "moodLevel">> & {
  readonly title?: string | null;
  readonly moodLevel?: MoodLevel | null;
};

/** An entry that is still being written. */
export interface JournalDraft {
  readonly title: string;
  readonly body: string;
  readonly moodLevel: MoodLevel | null;
  readonly hashtags: readonly string[];
}

/** Drafts lie beside the settings, one for a new entry and one per changed entry. */
const draftKey = (id?: string): string => (id ? `journal.draft/${id}` : "journal.draft");

const hasText = (title: string | null | undefined, body: string): boolean =>
  Boolean(title?.trim() || body.trim());

/** Public surface of the journal repository. */
export interface JournalRepository {
  list(filter?: JournalListFilter): Promise<JournalEntry[]>;
  byId(id: string): Promise<JournalEntry | null>;
  create(input: NewJournalEntry): Promise<JournalEntry>;
  /** Only what is named changes. `null` takes a title or mood away. */
  update(id: string, patch: JournalEntryPatch): Promise<JournalEntry>;
  delete(id: string): Promise<void>;
  /** What was being written when the app went away, to an entry or as a new one. */
  draft(id?: string): Promise<JournalDraft | null>;
  /** Overwrites the one before. `null` forgets it. */
  keepDraft(draft: JournalDraft | null, id?: string): Promise<void>;
  /** Total number of entries on disk. */
  count(): Promise<number>;
}

interface JournalRow {
  id: string;
  title: string | null;
  body: string;
  mood_level: number | null;
  hashtags: string | null;
  created_at: number;
  sync_status: string;
  remote_id: string | null;
  updated_at: number;
}

/** SQLite-backed implementation of {@link JournalRepository}. */
export function createSqliteJournalRepository(
  db: SQLiteDatabase,
): JournalRepository {
  const rowToEntry = (row: JournalRow): JournalEntry => ({
    id: row.id,
    title: optionalString(row.title),
    body: row.body,
    moodLevel: clampMoodLevel(optionalNumber(row.mood_level)),
    hashtags: decodeStringArray(row.hashtags),
    createdAt: row.created_at,
    syncStatus: parseSyncStatus(row.sync_status),
    remoteId: optionalString(row.remote_id),
    updatedAt: row.updated_at,
  });

  return {
    async list(filter) {
      const clauses: string[] = [];
      const params: (number | string)[] = [];
      if (filter?.fromDate) {
        clauses.push("created_at >= ?");
        params.push(filter.fromDate.getTime());
      }
      if (filter?.toDate) {
        clauses.push("created_at < ?");
        params.push(filter.toDate.getTime());
      }
      if (filter?.search && filter.search.trim().length > 0) {
        clauses.push("(LOWER(body) LIKE ? OR LOWER(IFNULL(title, '')) LIKE ?)");
        const needle = `%${filter.search.toLowerCase()}%`;
        params.push(needle, needle);
      }
      if (filter?.hashtag) {
        clauses.push("hashtags LIKE ?");
        params.push(`%${JSON.stringify(filter.hashtag).slice(1, -1)}%`);
      }
      const where = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
      const limit = typeof filter?.limit === "number"
        ? ` LIMIT ${Math.max(0, Math.floor(filter.limit))}`
        : "";
      const rows = await db.getAllAsync<JournalRow>(
        `SELECT * FROM journal_entries${where} ORDER BY created_at DESC${limit}`,
        params,
      );
      return rows.map(rowToEntry);
    },

    async byId(id) {
      const row = await db.getFirstAsync<JournalRow>(
        "SELECT * FROM journal_entries WHERE id = ?",
        [id],
      );
      return row ? rowToEntry(row) : null;
    },

    async create(input) {
      if (!hasText(input.title, input.body)) {
        throw new Error("A journal entry needs a title or a text.");
      }
      const now = Date.now();
      const createdAt = input.createdAt ?? now;
      const id = generateId();
      await db.runAsync(
        `INSERT INTO journal_entries (
          id, title, body, mood_level, hashtags, created_at,
          sync_status, remote_id, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending', NULL, ?)`,
        [
          id,
          input.title ?? null,
          input.body,
          input.moodLevel ?? null,
          encodeStringArray(input.hashtags),
          createdAt,
          now,
        ],
      );
      return {
        id,
        title: input.title,
        body: input.body,
        moodLevel: input.moodLevel,
        hashtags: input.hashtags,
        createdAt,
        syncStatus: "pending",
        updatedAt: now,
      };
    },

    async update(id, patch) {
      const existing = await db.getFirstAsync<JournalRow>(
        "SELECT * FROM journal_entries WHERE id = ?",
        [id],
      );
      if (!existing) {
        throw new Error(`Journal entry not found: ${id}`);
      }
      const now = Date.now();
      const next: JournalRow = {
        ...existing,
        title: patch.title !== undefined ? patch.title ?? null : existing.title,
        body: patch.body ?? existing.body,
        mood_level: patch.moodLevel !== undefined
          ? patch.moodLevel ?? null
          : existing.mood_level,
        hashtags: patch.hashtags !== undefined
          ? encodeStringArray(patch.hashtags)
          : existing.hashtags,
        created_at: patch.createdAt ?? existing.created_at,
        sync_status: "pending",
        updated_at: now,
      };
      if (!hasText(next.title, next.body)) {
        throw new Error("A journal entry needs a title or a text.");
      }
      await db.runAsync(
        `UPDATE journal_entries SET
           title = ?, body = ?, mood_level = ?, hashtags = ?, created_at = ?,
           sync_status = 'pending', updated_at = ?
         WHERE id = ?`,
        [
          next.title,
          next.body,
          next.mood_level,
          next.hashtags,
          next.created_at,
          next.updated_at,
          id,
        ],
      );
      return rowToEntry(next);
    },

    async delete(id) {
      await db.runAsync("DELETE FROM journal_entries WHERE id = ?", [id]);
      await db.runAsync("DELETE FROM settings WHERE key = ?", [draftKey(id)]);
    },

    async draft(id) {
      const row = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM settings WHERE key = ?",
        [draftKey(id)],
      );
      return row ? parseDraft(row.value) : null;
    },

    async keepDraft(draft, id) {
      if (!draft) {
        await db.runAsync("DELETE FROM settings WHERE key = ?", [draftKey(id)]);
        return;
      }
      await db.runAsync(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [draftKey(id), JSON.stringify(draft), Date.now()],
      );
    },

    async count() {
      const row = await db.getFirstAsync<{ n: number }>(
        "SELECT COUNT(*) AS n FROM journal_entries",
      );
      return row?.n ?? 0;
    },
  };
}

function parseDraft(value: string): JournalDraft | null {
  try {
    const { body, hashtags, moodLevel, title } = JSON.parse(value) as Partial<JournalDraft>;
    return {
      body: String(body ?? ""),
      hashtags: Array.isArray(hashtags) ? hashtags.map(String) : [],
      moodLevel: clampMoodLevel(typeof moodLevel === "number" ? moodLevel : undefined) ?? null,
      title: String(title ?? ""),
    };
  } catch {
    return null;
  }
}

function clampMoodLevel(value: number | undefined): MoodLevel | undefined {
  if (value === undefined) return undefined;
  const rounded = Math.round(value);
  if (rounded < 1) return 1;
  if (rounded > 5) return 5;
  return rounded as MoodLevel;
}

function parseSyncStatus(raw: string): SyncStatus {
  if (raw === "synced" || raw === "conflict") return raw;
  return "pending";
}
