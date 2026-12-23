/** CBT thought records: a situation, the thought, and another way to see it. */
export const MIGRATION_003_SQL = `
CREATE TABLE IF NOT EXISTS thought_records (
  id TEXT PRIMARY KEY NOT NULL,
  situation TEXT NOT NULL,
  thought TEXT NOT NULL,
  distortions TEXT NOT NULL DEFAULT '[]',
  emotion TEXT NOT NULL,
  reframe TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_thought_records_created_at
  ON thought_records(created_at DESC);
`;
