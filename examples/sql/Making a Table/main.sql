-- Every column has a name and a type
CREATE TABLE plants (
  id INTEGER PRIMARY KEY, -- counts up by itself
  name TEXT,
  height REAL,
  leaves INTEGER,
  photo BLOB
);

INSERT INTO plants (name, height, leaves) VALUES
  ('Fern', 12.5, 40),
  ('Cactus', 6, 0),
  ('Sam''s ivy', 30.25, 112); -- two quotes make one

INSERT INTO plants (name) VALUES ('Seed'); -- the rest are NULL, so there's nothing there

SELECT * FROM plants;
