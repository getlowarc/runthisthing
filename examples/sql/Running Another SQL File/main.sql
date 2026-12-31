-- This runs all of cities.sql, so its table is here
.read cities.sql

SELECT * FROM cities ORDER BY people DESC;

SELECT country, count(*) AS cities
FROM cities
GROUP BY country;
