CREATE TABLE sales (day TEXT, item TEXT, cups INTEGER);

INSERT INTO sales VALUES
  ('Monday', 'lemonade', 12), ('Monday', 'iced tea', 5),
  ('Tuesday', 'lemonade', 20), ('Tuesday', 'iced tea', 9),
  ('Wednesday', 'lemonade', 7), ('Wednesday', 'cocoa', 2);

-- squishes everything into one row
SELECT count(*) AS sales, sum(cups) AS cups, avg(cups) AS average, min(cups) AS worst, max(cups) AS best
FROM sales;

-- one row for each item
SELECT item, sum(cups) AS cups
FROM sales
GROUP BY item;

-- HAVING is WHERE for the groups
SELECT day, sum(cups) AS cups
FROM sales
GROUP BY day
HAVING sum(cups) > 10;
