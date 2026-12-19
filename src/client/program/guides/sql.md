# SQL guide

SQL is how you ask a database for things. Press Run, and every `SELECT` shows up as a table.

This file is only here to help. Change it or delete it whenever you want.

The database is SQLite. It starts empty every time you press Run, so your program has to make its tables first.

## Files

| File | What it does |
| --- | --- |
| `.sql` | SQL code. One of them is the main file, and that's the one that runs |
| `.md` | Docs, like this one. They all show up in the Docs tab |

- To pick which file runs, open a `.sql` file's menu and choose "Set as main file".
- To run another file, put `.read pets.sql` on its own line.

## Making a table

```sql
CREATE TABLE pets (
  id INTEGER PRIMARY KEY,
  name TEXT,
  kind TEXT,
  age INTEGER
);

INSERT INTO pets (name, kind, age) VALUES
  ('Biscuit', 'dog', 4),
  ('Pepper', 'cat', 9),
  ('Olive', 'cat', 2);
```

- Words go in single quotes. Two of them make one, like `'Sam''s dog'`.
- End everything with a `;`.
- An `INTEGER PRIMARY KEY` counts up by itself.

| Type | What it holds |
| --- | --- |
| `TEXT` | Words |
| `INTEGER` | Whole numbers |
| `REAL` | Numbers with a decimal |
| `BLOB` | Anything else |

`NULL` means there's nothing there.

## Asking for things

```sql
SELECT name, age FROM pets
WHERE kind = 'cat' AND age > 1
ORDER BY age DESC
LIMIT 10;
```

| Code | What it does |
| --- | --- |
| `SELECT *` | Gets every column |
| `WHERE` | Only rows that match |
| `=`, `<>`, `<`, `>=` | Same, different, less, at least |
| `AND`, `OR`, `NOT` | Puts checks together |
| `name LIKE 'B%'` | Starts with B. `%` is any letters |
| `age IN (2, 4)`, `age BETWEEN 2 AND 4` | One of these, or from one to the other |
| `name IS NULL` | There's nothing in it |
| `ORDER BY age` | Sorts them. Add `DESC` for biggest first |
| `LIMIT 10` | Only the first 10 |
| `age * 7 AS dog_years` | Does math, and names the column |

## Counting

```sql
SELECT kind, count(*) AS pets, avg(age) AS age
FROM pets
GROUP BY kind
HAVING count(*) > 1;
```

`count`, `sum`, `avg`, `min` and `max` squish rows into one. `GROUP BY` does it for each kind, and `HAVING` is `WHERE` for the groups.

## Using two tables

```sql
CREATE TABLE toys (pet INTEGER REFERENCES pets, toy TEXT);
INSERT INTO toys VALUES (1, 'ball'), (1, 'rope'), (3, 'mouse');

SELECT pets.name, toys.toy
FROM pets
JOIN toys ON toys.pet = pets.id;
```

`LEFT JOIN` keeps pets that don't have a toy too.

## Changing things

```sql
UPDATE pets SET age = age + 1 WHERE name = 'Olive';
DELETE FROM pets WHERE kind = 'dog';
DROP TABLE toys;
```

Without a `WHERE`, `UPDATE` and `DELETE` change every row.

## Finding problems

Errors go in the console, with the file and the line. The program stops there, but tables from before it still show.

`-- words` is a note that doesn't run. A table only shows its first 1,000 rows.
