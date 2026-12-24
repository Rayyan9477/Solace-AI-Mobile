/** The notifications inbox. */
import type { SQLiteDatabase } from "expo-sqlite";

import type { DueReminder, ReminderKind } from "../../reminders/reminders";

export interface InboxItem {
  readonly id: string;
  readonly kind: ReminderKind;
  readonly dueAt: number;
  readonly isRead: boolean;
}

export interface InboxRepository {
  has(id: string): Promise<boolean>;
  /** @returns false when it was there already, e.g. added by another tab */
  add(item: DueReminder): Promise<boolean>;
  /** Newest first. */
  list(): Promise<InboxItem[]>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
  unreadCount(): Promise<number>;
  /** Called after every change made here. @returns stops listening */
  subscribe(listener: () => void): () => void;
}

const KEPT_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

interface Row {
  readonly id: string;
  readonly kind: ReminderKind;
  readonly due_at: number;
  readonly read_at: number | null;
}

export function createSqliteInboxRepository(db: SQLiteDatabase): InboxRepository {
  const listeners = new Set<() => void>();
  const changed = (): void => listeners.forEach((listener) => listener());

  return {
    async has(id) {
      return (await db.getFirstAsync("SELECT id FROM inbox_items WHERE id = ?", [id])) !== null;
    },
    async add({ dueAt, id, kind }) {
      const { changes } = await db.runAsync(
        "INSERT OR IGNORE INTO inbox_items (id, kind, due_at, read_at) VALUES (?, ?, ?, NULL)",
        [id, kind, dueAt],
      );
      if (changes === 0) return false;
      await db.runAsync("DELETE FROM inbox_items WHERE due_at < ?", [
        dueAt - KEPT_DAYS * DAY_MS,
      ]);
      changed();
      return true;
    },
    async list() {
      const rows = await db.getAllAsync<Row>(
        "SELECT * FROM inbox_items ORDER BY due_at DESC, id",
      );
      return rows.map(({ due_at, id, kind, read_at }) => ({
        dueAt: due_at,
        id,
        isRead: read_at !== null,
        kind,
      }));
    },
    async markRead(id) {
      await db.runAsync(
        "UPDATE inbox_items SET read_at = ? WHERE id = ? AND read_at IS NULL",
        [Date.now(), id],
      );
      changed();
    },
    async markAllRead() {
      await db.runAsync("UPDATE inbox_items SET read_at = ? WHERE read_at IS NULL", [
        Date.now(),
      ]);
      changed();
    },
    async unreadCount() {
      const row = await db.getFirstAsync<{ count: number }>(
        "SELECT COUNT(*) AS count FROM inbox_items WHERE read_at IS NULL",
      );
      return row?.count ?? 0;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
