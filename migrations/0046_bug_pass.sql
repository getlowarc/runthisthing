-- an offer to lead is from the leader who made it, so it can't stay once someone else leads
CREATE TRIGGER new_leader AFTER UPDATE OF role ON team_members WHEN new.role = 'leader' BEGIN
  DELETE FROM team_invites WHERE team = new.team AND person IN (SELECT person FROM team_members WHERE team = new.team);
END;

-- taking an @name out keeps the row, so putting it back doesn't tell them again
ALTER TABLE mentions ADD COLUMN gone INTEGER NOT NULL DEFAULT 0;

-- deleting a program clears these, and without an index that reads everyone
CREATE INDEX people_picture ON people (picture) WHERE picture IS NOT NULL;
CREATE INDEX people_banner ON people (banner) WHERE banner IS NOT NULL;
CREATE INDEX teams_picture ON teams (picture) WHERE picture IS NOT NULL;
CREATE INDEX teams_banner ON teams (banner) WHERE banner IS NOT NULL;
-- how many someone sent today
CREATE INDEX reports_person ON reports (person, created);
