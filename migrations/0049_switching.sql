-- Who can switch into an account. It asks first, so accepted is 0 until they say yes
CREATE TABLE switchers (
  account TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  accepted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account, person),
  CHECK (account <> person)
) STRICT;
CREATE INDEX switchers_person ON switchers (person);

-- the account someone switched into. The sign-in is still theirs, so signing them out ends this too
ALTER TABLE session ADD COLUMN acting TEXT REFERENCES people ON DELETE SET NULL;
CREATE INDEX session_acting ON session (acting) WHERE acting IS NOT NULL;

-- who really wrote it, if they had switched
ALTER TABLE posts ADD COLUMN wrote TEXT REFERENCES people ON DELETE SET NULL;
CREATE INDEX posts_wrote ON posts (wrote) WHERE wrote IS NOT NULL;

-- coming off the list ends it for good, even if they get added again later
CREATE TRIGGER switcher_gone AFTER DELETE ON switchers BEGIN
  UPDATE session SET acting = NULL WHERE userId = old.person AND acting = old.account;
END;
