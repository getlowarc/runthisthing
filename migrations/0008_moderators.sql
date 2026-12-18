-- Added by hand for now, with: wrangler d1 execute DB --local --command "INSERT INTO moderators (person) SELECT id FROM people WHERE name = 'their-name'"
CREATE TABLE moderators (
  person TEXT PRIMARY KEY REFERENCES people ON DELETE CASCADE,
  added INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER))
) STRICT;

-- Who closed a report and what they did, so there's a record
ALTER TABLE reports ADD COLUMN closed_by TEXT REFERENCES people ON DELETE SET NULL;
ALTER TABLE reports ADD COLUMN outcome TEXT CHECK (outcome IN ('kept', 'removed'));
CREATE INDEX reports_open ON reports (closed, kind, target);
