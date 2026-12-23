-- Comments can be on a lesson too, like making-a-game.setup. SQLite can't change a CHECK, so the table gets remade.
-- Votes and mutes get remade first, or dropping the old comments would take them along
DROP TRIGGER clear_comments;
CREATE TABLE comments_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program TEXT REFERENCES programs ON DELETE CASCADE,
  post INTEGER REFERENCES posts ON DELETE CASCADE,
  lesson TEXT, -- they're files in courses/, so there's nothing here to point at
  parent INTEGER REFERENCES comments_new ON DELETE CASCADE,
  author TEXT REFERENCES people ON DELETE SET NULL, -- empty once their account is gone, so the replies stay
  text TEXT NOT NULL,
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  edited INTEGER,
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  locked INTEGER NOT NULL DEFAULT 0 CHECK (locked IN (0, 1)), -- only developers can reply
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)), -- leaves a gap when it has replies
  CHECK ((program IS NOT NULL) + (post IS NOT NULL) + (lesson IS NOT NULL) = 1)
) STRICT;
-- keeps counting from the same number, since reports point at old ones
INSERT INTO comments_new (id, lesson, text) SELECT seq, '', '' FROM sqlite_sequence WHERE name = 'comments';
DELETE FROM comments_new;
INSERT INTO comments_new (id, program, post, parent, author, text, created, edited, pinned, locked, deleted)
  SELECT id, program, post, parent, author, text, created, edited, pinned, locked, deleted FROM comments;

CREATE TABLE comment_votes_new (
  comment INTEGER NOT NULL REFERENCES comments_new ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  vote INTEGER NOT NULL CHECK (vote IN (1, -1)),
  PRIMARY KEY (comment, person)
) STRICT;
INSERT INTO comment_votes_new (comment, person, vote) SELECT comment, person, vote FROM comment_votes;
CREATE TABLE muted_threads_new (
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  comment INTEGER NOT NULL REFERENCES comments_new ON DELETE CASCADE,
  PRIMARY KEY (person, comment)
) STRICT;
INSERT INTO muted_threads_new (person, comment) SELECT person, comment FROM muted_threads;

DROP TABLE comment_votes;
DROP TABLE muted_threads;
DROP TABLE comments;
ALTER TABLE comments_new RENAME TO comments;
ALTER TABLE comment_votes_new RENAME TO comment_votes;
ALTER TABLE muted_threads_new RENAME TO muted_threads;
CREATE INDEX comments_program ON comments (program, created);
CREATE INDEX comments_post ON comments (post, created);
CREATE INDEX comments_lesson ON comments (lesson, created);
CREATE INDEX comments_parent ON comments (parent);
CREATE INDEX comments_author ON comments (author, created);
CREATE INDEX comment_votes_person ON comment_votes (person);
CREATE INDEX muted_threads_comment ON muted_threads (comment);
CREATE TRIGGER clear_comments BEFORE DELETE ON people BEGIN
  UPDATE comments SET text = '', deleted = 1, pinned = 0 WHERE author = old.id;
END;
