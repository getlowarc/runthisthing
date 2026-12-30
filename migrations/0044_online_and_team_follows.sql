CREATE TABLE team_follows (
  team INTEGER NOT NULL REFERENCES teams ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  PRIMARY KEY (team, person)
) STRICT;
CREATE INDEX team_follows_person ON team_follows (person);

-- When they last had the site open, to the minute. Empty if they turned off showing it
ALTER TABLE people ADD COLUMN online INTEGER DEFAULT 0;
