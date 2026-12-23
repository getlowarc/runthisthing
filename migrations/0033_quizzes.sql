-- The questions for quizzes and tests. They aren't in the repo since they have the answers. scripts/quizzes.ts puts them here
CREATE TABLE quizzes (
  course TEXT NOT NULL,
  lesson TEXT NOT NULL,
  test INTEGER NOT NULL,
  questions TEXT NOT NULL,
  PRIMARY KEY (course, lesson)
) STRICT, WITHOUT ROWID;

-- Your best score on a quiz or test, out of 100
ALTER TABLE progress ADD COLUMN score INTEGER;
