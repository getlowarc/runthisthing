-- Who a comment or post says the @name of, so they get told
CREATE TABLE mentions (
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  comment INTEGER REFERENCES comments ON DELETE CASCADE,
  post INTEGER REFERENCES posts ON DELETE CASCADE,
  created INTEGER NOT NULL,
  CHECK ((comment IS NULL) <> (post IS NULL)),
  UNIQUE (comment, person),
  UNIQUE (post, person)
) STRICT;
CREATE INDEX mentions_person ON mentions (person);

-- The activity you turned off in News, as JSON. See src/noteKinds.ts
ALTER TABLE people ADD COLUMN news_off TEXT NOT NULL DEFAULT '[]';

-- when a leader's account goes, the captain who's been there longest leads, or the member. With nobody left the team goes too
DROP TRIGGER leader_gone;
CREATE TRIGGER leader_gone AFTER DELETE ON team_members WHEN old.role = 'leader' AND EXISTS (SELECT 1 FROM teams WHERE id = old.team) BEGIN
  UPDATE team_members SET role = 'leader' WHERE team = old.team AND person = (SELECT person FROM team_members WHERE team = old.team ORDER BY role = 'captain' DESC, joined LIMIT 1);
  DELETE FROM teams WHERE id = old.team AND NOT EXISTS (SELECT 1 FROM team_members WHERE team = old.team);
END;

-- an invite for someone on the team is to lead it, so it can't stay after they leave
CREATE TRIGGER left_offer AFTER DELETE ON team_members BEGIN
  DELETE FROM team_invites WHERE team = old.team AND person = old.person;
END;
