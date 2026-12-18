-- Teams and suggestions can be reported too. The server checks kind now, so adding one doesn't mean remaking the table
CREATE TABLE reports_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person TEXT REFERENCES people ON DELETE SET NULL,
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '' CHECK (length(details) <= 500),
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  closed INTEGER,
  closed_by TEXT REFERENCES people ON DELETE SET NULL,
  outcome TEXT CHECK (outcome IN ('kept', 'removed')),
  alerted INTEGER, -- when moderators got an email about it, only for urgent ones
  UNIQUE (person, kind, target)
) STRICT;
INSERT INTO reports_new (id, person, kind, target, reason, details, created, closed, closed_by, outcome)
  SELECT id, person, kind, target, reason, details, created, closed, closed_by, outcome FROM reports;
DROP TABLE reports;
ALTER TABLE reports_new RENAME TO reports;
CREATE INDEX reports_target ON reports (kind, target);
CREATE INDEX reports_open ON reports (closed, kind, target);

-- They can still read, report, block, and delete their own things
CREATE TABLE suspensions (
  person TEXT PRIMARY KEY REFERENCES people ON DELETE CASCADE,
  until INTEGER, -- empty means until a moderator lifts it
  by TEXT REFERENCES people ON DELETE SET NULL,
  created INTEGER NOT NULL
) STRICT;

-- Locked copies of serious things, for the police or NCMEC. Nothing on the site shows these, they're only read by hand.
-- person isn't linked to people, so it outlives the account. src/server/chores.ts deletes them after 13 months
CREATE TABLE evidence (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  person TEXT,
  name TEXT,
  email TEXT,
  sign_ins TEXT, -- JSON
  content TEXT, -- JSON for anything with more than text
  reason TEXT,
  created INTEGER NOT NULL
) STRICT;
CREATE INDEX evidence_target ON evidence (kind, target);
CREATE INDEX evidence_created ON evidence (created);

-- When they last used the site, to the day. Empty for anyone who never came back after signing up, so go by createdAt
ALTER TABLE "user" ADD COLUMN active INTEGER;
UPDATE "user" SET active = CAST(unixepoch('subsec') * 1000 AS INTEGER);
