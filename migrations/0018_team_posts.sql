-- The team a post was made for. If the team goes, it's just a normal post
ALTER TABLE posts ADD COLUMN team INTEGER REFERENCES teams ON DELETE SET NULL;
CREATE INDEX posts_team ON posts (team, created);
