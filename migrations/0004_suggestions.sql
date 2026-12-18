-- What the original looked like when it was forked, as JSON. Without it, anything added to
-- the original later would look like the fork deleted it
CREATE TABLE fork_bases (
  program TEXT PRIMARY KEY REFERENCES programs ON DELETE CASCADE,
  files TEXT NOT NULL
) STRICT;
INSERT INTO fork_bases (program, files)
  SELECT id, (SELECT json_group_object(path, text) FROM files WHERE program = p.forked_from) FROM programs p WHERE forked_from IS NOT NULL;

-- A fork's changes, sent back to the original
CREATE TABLE suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program TEXT NOT NULL REFERENCES programs ON DELETE CASCADE,
  fork TEXT REFERENCES programs ON DELETE SET NULL,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  note TEXT NOT NULL CHECK (length(note) BETWEEN 1 AND 500),
  files TEXT NOT NULL, -- a copy as JSON, so it can't change while someone's looking at it. Emptied when it closes
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  closed INTEGER,
  accepted INTEGER NOT NULL DEFAULT 0 CHECK (accepted IN (0, 1))
) STRICT;
CREATE INDEX suggestions_program ON suggestions (program, updated);
CREATE INDEX suggestions_person ON suggestions (person);
CREATE INDEX suggestions_fork ON suggestions (fork);
CREATE UNIQUE INDEX suggestions_open ON suggestions (fork) WHERE closed IS NULL; -- one at a time

-- Deleting a fork takes back what it suggested
CREATE TRIGGER take_back BEFORE DELETE ON programs BEGIN
  DELETE FROM suggestions WHERE fork = old.id AND closed IS NULL;
END;
