-- Run once to create the table:
--   npx wrangler d1 execute prime-auto-db --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS cars (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  km          INTEGER NOT NULL DEFAULT 0,
  price       INTEGER NOT NULL,
  gear        TEXT NOT NULL DEFAULT 'Automatic',
  fuel        TEXT NOT NULL DEFAULT 'Petrol',
  kind        TEXT NOT NULL DEFAULT 'suv',
  color       TEXT NOT NULL DEFAULT 'White',
  tag         TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'available',
  description TEXT NOT NULL DEFAULT '',
  photos      TEXT NOT NULL DEFAULT '[]',
  added       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cars_status_added ON cars (status, added DESC);
