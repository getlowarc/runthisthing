-- Reports can also be requests to let programs load from a site. SQLite can't change a CHECK, so the table gets remade
CREATE TABLE reports_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person TEXT REFERENCES people ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('person', 'program', 'post', 'comment', 'site')),
  target TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '' CHECK (length(details) <= 500),
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  closed INTEGER,
  closed_by TEXT REFERENCES people ON DELETE SET NULL,
  outcome TEXT CHECK (outcome IN ('kept', 'removed')),
  UNIQUE (person, kind, target)
) STRICT;
INSERT INTO reports_new (id, person, kind, target, reason, details, created, closed, closed_by, outcome)
  SELECT id, person, kind, target, reason, details, created, closed, closed_by, outcome FROM reports;
DROP TABLE reports;
ALTER TABLE reports_new RENAME TO reports;
CREATE INDEX reports_target ON reports (kind, target);
CREATE INDEX reports_open ON reports (closed, kind, target);
