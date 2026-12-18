-- What moderators removed and why, so the person who made it gets told
CREATE TABLE removals (
  id INTEGER PRIMARY KEY,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  kind TEXT NOT NULL,
  what TEXT,
  reason TEXT,
  created INTEGER NOT NULL
);
CREATE INDEX removals_person ON removals (person, created);
