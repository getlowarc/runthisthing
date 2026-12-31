CREATE TABLE players (name TEXT, team TEXT, score INTEGER);
CREATE TABLE old_scores (score INTEGER);

INSERT INTO players VALUES ('Mia', 'red', 10), ('Otto', 'blue', 25), ('Zoe', 'red', 40);
SELECT * FROM players;

UPDATE players SET score = score + 5 WHERE team = 'red';
SELECT * FROM players;

DELETE FROM players WHERE score < 20;
SELECT * FROM players;

-- without a WHERE, it changes every row
UPDATE players SET score = 0;
SELECT * FROM players;

DROP TABLE old_scores; -- the whole table is gone
SELECT name AS tables_left FROM sqlite_schema;
