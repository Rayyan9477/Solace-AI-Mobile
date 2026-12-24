/** Reminders that were given, and whether they were read. */
export const MIGRATION_004_SQL = `
CREATE TABLE IF NOT EXISTS inbox_items (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  due_at INTEGER NOT NULL,
  read_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_inbox_items_due_at ON inbox_items(due_at DESC);
`;
