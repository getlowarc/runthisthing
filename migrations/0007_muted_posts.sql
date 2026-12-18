CREATE TABLE muted_posts (
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  post INTEGER NOT NULL REFERENCES posts ON DELETE CASCADE,
  PRIMARY KEY (person, post)
) STRICT;
CREATE INDEX muted_posts_post ON muted_posts (post);
