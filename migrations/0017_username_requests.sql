-- Asking for a username someone else isn't using. Two moderators have to say yes, then the owner gets 30 days to come back
CREATE TABLE username_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  owner TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  name TEXT NOT NULL,
  why TEXT NOT NULL CHECK (length(why) BETWEEN 1 AND 500),
  created INTEGER NOT NULL,
  approved INTEGER,
  closed INTEGER,
  outcome TEXT CHECK (outcome IN ('given', 'declined', 'canceled'))
) STRICT;
CREATE UNIQUE INDEX username_requests_open ON username_requests (person) WHERE closed IS NULL;
CREATE INDEX username_requests_owner ON username_requests (owner) WHERE closed IS NULL;

-- kind and target are the same as in reports, plus 'username' with a request's id
CREATE TABLE votes (
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  yes INTEGER NOT NULL CHECK (yes IN (0, 1)),
  PRIMARY KEY (kind, target, person)
) STRICT;

-- What moderators say to each other about a report or request. Nobody else sees it, and nobody can change it
CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  person TEXT REFERENCES people ON DELETE SET NULL,
  text TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 2000),
  created INTEGER NOT NULL
) STRICT;
CREATE INDEX notes_target ON notes (kind, target);
