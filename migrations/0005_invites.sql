-- Asked to be a developer, but hasn't said yes yet
CREATE TABLE invites (
  program TEXT NOT NULL REFERENCES programs ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  created INTEGER NOT NULL,
  PRIMARY KEY (program, person)
) STRICT;
CREATE INDEX invites_person ON invites (person);
