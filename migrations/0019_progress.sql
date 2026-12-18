-- Lessons each person finished. The lessons are files in courses/, so there's nothing here to point at
CREATE TABLE progress (
  person TEXT NOT NULL REFERENCES people ON DELETE CASCADE,
  course TEXT NOT NULL,
  lesson TEXT NOT NULL,
  finished INTEGER NOT NULL DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)),
  PRIMARY KEY (person, course, lesson)
) STRICT, WITHOUT ROWID;
