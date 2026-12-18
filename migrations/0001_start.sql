-- Times are in milliseconds, like Date.now()
-- Thumbs-up, forks and scores get counted when they're needed. TODO: save the totals if that gets slow

-- What everyone can see. Emails and passwords don't go in here
CREATE TABLE people (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE
    CHECK (length(name) BETWEEN 2 AND 30 AND name GLOB '[A-Za-z0-9]*' AND name NOT GLOB '*[^A-Za-z0-9_-]*'),
  bio TEXT NOT NULL DEFAULT '' CHECK (length(bio) <= 200),
  picture TEXT REFERENCES programs ON DELETE SET NULL, -- both use a program's thumbnail
  banner TEXT REFERENCES programs ON DELETE SET NULL,
  joined INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER))
) STRICT;

CREATE TABLE programs (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(6)))),
  owner TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  forked_from TEXT REFERENCES programs ON DELETE SET NULL,
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  updated INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER))
) STRICT;
CREATE INDEX programs_owner ON programs (owner, updated);
CREATE INDEX programs_forked_from ON programs (forked_from);
CREATE INDEX programs_created ON programs (created);

-- Folders end with a slash and have no text, same as the editor
CREATE TABLE files (
  program TEXT NOT NULL REFERENCES programs ON DELETE CASCADE,
  path TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (program, path)
) STRICT;

-- Everyone who can change the code. The owner is in here too
CREATE TABLE developers (
  program TEXT NOT NULL REFERENCES programs ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  updated INTEGER, -- when they last changed the code
  PRIMARY KEY (program, person)
) STRICT;
CREATE INDEX developers_person ON developers (person);

CREATE TRIGGER owner_is_developer AFTER INSERT ON programs BEGIN
  INSERT INTO developers (program, person, updated) VALUES (new.id, new.owner, new.created);
END;

CREATE TABLE likes (
  program TEXT NOT NULL REFERENCES programs ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  PRIMARY KEY (program, person)
) STRICT;
CREATE INDEX likes_person ON likes (person);

-- Friends follow each other. Best friends both have best on
CREATE TABLE follows (
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  follows TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  best INTEGER NOT NULL DEFAULT 0 CHECK (best IN (0, 1)),
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  PRIMARY KEY (person, follows),
  CHECK (person <> follows)
) STRICT;
CREATE INDEX follows_follows ON follows (follows);

CREATE TABLE blocks (
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  blocked TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  PRIMARY KEY (person, blocked),
  CHECK (person <> blocked)
) STRICT;
CREATE INDEX blocks_blocked ON blocks (blocked);

CREATE TABLE posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  author TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  program TEXT REFERENCES programs ON DELETE SET NULL,
  from_site INTEGER NOT NULL DEFAULT 0 CHECK (from_site IN (0, 1)), -- goes to everyone
  text TEXT NOT NULL,
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  edited INTEGER
) STRICT;
CREATE INDEX posts_author ON posts (author, created);
CREATE INDEX posts_program ON posts (program);
CREATE INDEX posts_created ON posts (created);

-- On a program or a post, never both. Replies have a parent
CREATE TABLE comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program TEXT REFERENCES programs ON DELETE CASCADE,
  post INTEGER REFERENCES posts ON DELETE CASCADE,
  parent INTEGER REFERENCES comments ON DELETE CASCADE,
  author TEXT REFERENCES people ON DELETE SET NULL, -- empty once their account is gone, so the replies stay
  text TEXT NOT NULL,
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  edited INTEGER,
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  locked INTEGER NOT NULL DEFAULT 0 CHECK (locked IN (0, 1)), -- only developers can reply
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1)), -- leaves a gap when it has replies
  CHECK ((program IS NULL) <> (post IS NULL))
) STRICT;
CREATE INDEX comments_program ON comments (program, created);
CREATE INDEX comments_post ON comments (post, created);
CREATE INDEX comments_parent ON comments (parent);
CREATE INDEX comments_author ON comments (author, created);

-- An account that's gone shouldn't leave its words behind
CREATE TRIGGER clear_comments BEFORE DELETE ON people BEGIN
  UPDATE comments SET text = '', deleted = 1, pinned = 0 WHERE author = old.id;
END;

CREATE TABLE post_votes (
  post INTEGER NOT NULL REFERENCES posts ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  vote INTEGER NOT NULL CHECK (vote IN (1, -1)),
  PRIMARY KEY (post, person)
) STRICT;
CREATE INDEX post_votes_person ON post_votes (person);

CREATE TABLE comment_votes (
  comment INTEGER NOT NULL REFERENCES comments ON DELETE CASCADE,
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  vote INTEGER NOT NULL CHECK (vote IN (1, -1)),
  PRIMARY KEY (comment, person)
) STRICT;
CREATE INDEX comment_votes_person ON comment_votes (person);

-- Posts you hid, and threads you don't want notifications from
CREATE TABLE hidden_posts (
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  post INTEGER NOT NULL REFERENCES posts ON DELETE CASCADE,
  PRIMARY KEY (person, post)
) STRICT;
CREATE INDEX hidden_posts_post ON hidden_posts (post);

CREATE TABLE muted_threads (
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  comment INTEGER NOT NULL REFERENCES comments ON DELETE CASCADE,
  PRIMARY KEY (person, comment)
) STRICT;
CREATE INDEX muted_threads_comment ON muted_threads (comment);

-- Not linked to the thing itself, so deleting something doesn't hide that it was reported
CREATE TABLE reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person TEXT REFERENCES people ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('person', 'program', 'post', 'comment')),
  target TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '' CHECK (length(details) <= 500),
  created INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  closed INTEGER,
  UNIQUE (person, kind, target)
) STRICT;
CREATE INDEX reports_target ON reports (kind, target);
