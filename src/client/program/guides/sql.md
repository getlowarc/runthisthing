# SQL Guide

Version 1.2, updated December 31, 2026

SQL is how you ask a database for things. Press Run, and every `SELECT` shows up as a table.

This file is only here to help. Change it or delete it whenever you want.

The database is SQLite. It starts empty every time you press Run, so your program has to make its tables first.

## Files

| File | What it does |
| --- | --- |
| `.sql` | SQL code. One of them is the main file, and that's the one that runs |
| `.md` | Docs, like this one. They all show up in the Docs tab |

- To pick which file runs, open a `.sql` file's menu and choose "Set as Main File".
- To run another file, put `.read pets.sql` on its own line.

Example: [Running Another SQL File]

## Making a Table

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

Example: [Making a Table]

- Words go in single quotes. Two of them make one, like `'Sam''s dog'`.
- End everything with a `;`.
- An `INTEGER PRIMARY KEY` counts up by itself.

| Type | What it holds |
| --- | --- |
| [`TEXT`][Making a Table] | Words |
| [`INTEGER`][Making a Table] | Whole numbers |
| [`REAL`][Making a Table] | Numbers with a decimal |
| [`BLOB`][Making a Table] | Anything else |

`NULL` means there's nothing there.

## Asking for Things

```sql
SELECT name, age FROM pets
WHERE kind = 'cat' AND age > 1
ORDER BY age DESC
LIMIT 10;
```

Examples: [Finding Rows], [Sorting and Math]

| Code | What it does |
| --- | --- |
| [`SELECT *`][Finding Rows] | Gets every column |
| [`WHERE`][Finding Rows] | Only rows that match |
| `=`, `<>`, `<`, `>=` | Same, different, less, at least |
| [`AND`][Finding Rows], [`OR`][Finding Rows], [`NOT`][Finding Rows] | Puts checks together |
| [`name LIKE 'B%'`][Finding Rows] | Starts with B. `%` is any letters |
| [`age IN (2, 4)`][Finding Rows], [`age BETWEEN 2 AND 4`][Finding Rows] | One of these, or from one to the other |
| [`name IS NULL`][Finding Rows] | There's nothing in it |
| [`ORDER BY age`][Sorting and Math] | Sorts them. Add `DESC` for biggest first |
| [`LIMIT 10`][Sorting and Math] | Only the first 10 |
| [`age * 7 AS dog_years`][Sorting and Math] | Does math, and names the column |

## Counting

```sql
SELECT kind, count(*) AS pets, avg(age) AS age
FROM pets
GROUP BY kind
HAVING count(*) > 1;
```

Example: [Counting and Groups]

`count`, `sum`, `avg`, `min` and `max` squish rows into one. `GROUP BY` does it for each kind, and `HAVING` is `WHERE` for the groups.

## Using Two Tables

```sql
CREATE TABLE toys (pet INTEGER REFERENCES pets, toy TEXT);
INSERT INTO toys VALUES (1, 'ball'), (1, 'rope'), (3, 'mouse');

SELECT pets.name, toys.toy
FROM pets
JOIN toys ON toys.pet = pets.id;
```

Example: [Joining Two Tables]

`LEFT JOIN` keeps pets that don't have a toy too.

## Changing Things

```sql
UPDATE pets SET age = age + 1 WHERE name = 'Olive';
DELETE FROM pets WHERE kind = 'dog';
DROP TABLE toys;
```

Example: [Changing and Deleting]

Without a `WHERE`, `UPDATE` and `DELETE` change every row.

## Finding Problems

Errors go in the console, with the file and the line. The program stops there, but tables from before it still show.

`-- words` is a note that doesn't run. A table only shows its first 1,000 rows.

[Changing and Deleting]: https://runthisthing.com/program/70b3af995e52
[Counting and Groups]: https://runthisthing.com/program/234d07b488cd
[Finding Rows]: https://runthisthing.com/program/a25f8564cf18
[Joining Two Tables]: https://runthisthing.com/program/9c27389c9d8f
[Making a Table]: https://runthisthing.com/program/d2dc8255a8a1
[Running Another SQL File]: https://runthisthing.com/program/59104f39628f
[Sorting and Math]: https://runthisthing.com/program/1eebb4327038
