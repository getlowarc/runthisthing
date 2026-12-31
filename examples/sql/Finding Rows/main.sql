CREATE TABLE movies (name TEXT, kind TEXT, year INTEGER, stars INTEGER);

INSERT INTO movies VALUES
  ('Big Dog', 'funny', 2019, 4),
  ('Blue Moon', 'space', 2021, 5),
  ('Bad Soup', 'funny', 2015, 2),
  ('Mars Trip', 'space', 2018, 3),
  ('The Barn', 'scary', 2020, NULL),
  ('Owl Town', 'funny', 2023, 5);

SELECT * FROM movies WHERE kind = 'funny';
SELECT * FROM movies WHERE kind <> 'funny' AND year >= 2020;
SELECT * FROM movies WHERE stars < 3 OR stars = 5;
SELECT * FROM movies WHERE NOT kind = 'space';

SELECT name FROM movies WHERE name LIKE 'B%'; -- starts with B
SELECT name FROM movies WHERE name LIKE '%oo%'; -- has oo in it
SELECT name, year FROM movies WHERE year IN (2015, 2023);
SELECT name, year FROM movies WHERE year BETWEEN 2018 AND 2020;
SELECT name FROM movies WHERE stars IS NULL;
