-- Teams get a picture and a banner. Both use a program's thumbnail, like on profiles
ALTER TABLE teams ADD COLUMN picture TEXT REFERENCES programs ON DELETE SET NULL;
ALTER TABLE teams ADD COLUMN banner TEXT REFERENCES programs ON DELETE SET NULL;

-- taking a program off the team takes its picture off too
CREATE TRIGGER off_team AFTER DELETE ON team_programs BEGIN
  UPDATE teams SET picture = nullif(picture, old.program), banner = nullif(banner, old.program) WHERE id = old.team;
END;

-- anyone can join an open team. On a private one you ask, and the leader or a captain lets you in
ALTER TABLE teams ADD COLUMN open INTEGER NOT NULL DEFAULT 0 CHECK (open IN (0, 1));
ALTER TABLE team_members ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1));
ALTER TABLE team_members ADD COLUMN let_in TEXT REFERENCES people ON DELETE SET NULL; -- who said yes, if they asked

CREATE TABLE team_requests (
  team INTEGER NOT NULL REFERENCES teams ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  PRIMARY KEY (team, person)
) STRICT;
CREATE INDEX team_requests_person ON team_requests (person);

-- however someone gets on the team, there's nothing left to answer
CREATE TRIGGER joined_team AFTER INSERT ON team_members BEGIN
  DELETE FROM team_invites WHERE team = new.team AND person = new.person;
  DELETE FROM team_requests WHERE team = new.team AND person = new.person;
END;
