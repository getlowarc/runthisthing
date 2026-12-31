CREATE TABLE people (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE books (person INTEGER REFERENCES people, book TEXT);

INSERT INTO people (name) VALUES ('Ana'), ('Lee'), ('Sam');
INSERT INTO books VALUES (1, 'Birds'), (1, 'Robots'), (3, 'Soup');

-- only people with a book
SELECT people.name, books.book
FROM people
JOIN books ON books.person = people.id;

-- everybody, even without one
SELECT people.name, books.book
FROM people
LEFT JOIN books ON books.person = people.id;

SELECT people.name, count(books.book) AS books
FROM people
LEFT JOIN books ON books.person = people.id
GROUP BY people.id;
