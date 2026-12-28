-- new accounts wait a few days to comment and post, unless a moderator approves them
ALTER TABLE people ADD COLUMN approved INTEGER NOT NULL DEFAULT 0;
UPDATE people SET approved = 1; -- everyone who's already here
