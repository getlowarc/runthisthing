-- Teams. One leader, who picks captains. Captains can invite and remove members
CREATE TABLE teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE
    CHECK (length(name) BETWEEN 2 AND 30 AND name GLOB '[A-Za-z0-9]*' AND name NOT GLOB '*[^A-Za-z0-9_-]*'),
  bio TEXT NOT NULL DEFAULT '' CHECK (length(bio) <= 200),
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER))
) STRICT;

CREATE TABLE team_members (
  team INTEGER NOT NULL REFERENCES teams ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'captain', 'member')),
  joined INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  PRIMARY KEY (team, person)
) STRICT;
CREATE INDEX team_members_person ON team_members (person);
CREATE UNIQUE INDEX one_leader ON team_members (team) WHERE role = 'leader';

-- a team whose leader's account is gone goes too
CREATE TRIGGER leader_gone AFTER DELETE ON team_members WHEN old.role = 'leader' BEGIN
  DELETE FROM teams WHERE id = old.team;
END;

CREATE TABLE team_invites (
  team INTEGER NOT NULL REFERENCES teams ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  PRIMARY KEY (team, person)
) STRICT;
CREATE INDEX team_invites_person ON team_invites (person);

-- programs shown on the team's page. Only the program's owner adds them, and only while they're on the team
CREATE TABLE team_programs (
  team INTEGER NOT NULL REFERENCES teams ON DELETE CASCADE,
  program TEXT NOT NULL REFERENCES programs ON DELETE CASCADE,
  added INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  PRIMARY KEY (team, program)
) STRICT;
CREATE INDEX team_programs_program ON team_programs (program);

-- leaving takes your programs off the team
CREATE TRIGGER left_team AFTER DELETE ON team_members BEGIN
  DELETE FROM team_programs WHERE team = old.team AND program IN (SELECT id FROM programs WHERE owner = old.person);
END;
