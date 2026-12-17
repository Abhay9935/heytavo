PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=3000;
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS staff(
  id INTEGER PRIMARY KEY,
  login TEXT NOT NULL UNIQUE COLLATE NOCASE,
  hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('manager','reviewer'))
) STRICT;
CREATE TABLE IF NOT EXISTS sessions(
  digest TEXT PRIMARY KEY,
  staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS requests(
  id INTEGER PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 1000),
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','declined')),
  reviewer INTEGER REFERENCES staff(id),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK((state='pending') = (reviewer IS NULL))
) STRICT;
CREATE INDEX IF NOT EXISTS inbox ON requests(state,id);
PRAGMA user_version=1;
COMMIT;
