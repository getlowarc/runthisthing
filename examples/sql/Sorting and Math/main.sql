CREATE TABLE snacks (name TEXT, price REAL, amount INTEGER);

INSERT INTO snacks VALUES
  ('Chips', 1.5, 20),
  ('Apple', 0.75, 50),
  ('Cookie', 2, 12),
  ('Juice', 1.25, 30);

-- smallest first
SELECT * FROM snacks ORDER BY price;

-- biggest first, and only two
SELECT * FROM snacks ORDER BY price DESC LIMIT 2;

-- AS names the new column
SELECT name, price * amount AS all_of_them, round(price * 1.07, 2) AS with_tax
FROM snacks
ORDER BY all_of_them DESC;
