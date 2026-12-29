-- You can report something again once a moderator dealt with your last report. The old one stays how it was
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
  alerted INTEGER -- when moderators got an email about it, only for urgent ones
) STRICT;
INSERT INTO reports_new (id, person, kind, target, reason, details, created, closed, closed_by, outcome, alerted)
  SELECT id, person, kind, target, reason, details, created, closed, closed_by, outcome, alerted FROM reports;
DROP TABLE reports;
ALTER TABLE reports_new RENAME TO reports;
CREATE INDEX reports_target ON reports (kind, target);
CREATE INDEX reports_open ON reports (closed, kind, target);
CREATE UNIQUE INDEX one_open_report ON reports (person, kind, target) WHERE closed IS NULL;
