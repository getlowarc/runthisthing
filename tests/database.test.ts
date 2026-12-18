import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

const folder = new URL("../migrations/", import.meta.url);

function open() {
  const db = new DatabaseSync(":memory:"); // checks links between tables, same as D1
  for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
  db.exec(`
    INSERT INTO people (id, name) VALUES ('a', 'orbitkid'), ('b', 'mossy');
    INSERT INTO programs (id, owner, name) VALUES ('p', 'a', 'Space Dodge');
    INSERT INTO programs (id, owner, name, forked_from) VALUES ('q', 'b', 'Space Dodge 2', 'p');
    INSERT INTO files (program, path, text) VALUES ('p', 'index.html', 'hi');
    INSERT INTO comments (id, program, author, text) VALUES (1, 'p', 'b', 'nice');
    INSERT INTO comments (id, program, parent, author, text) VALUES (2, 'p', 1, 'a', 'thanks');
  `);
  return db;
}
const count = (db: DatabaseSync, from: string) => db.prepare(`SELECT count(*) AS n FROM ${from}`).get()!.n;

test("the owner is a developer", () => {
  assert.equal(count(open(), "developers WHERE program = 'p' AND person = 'a'"), 1);
});

test("bad data is refused", () => {
  const db = open();
  for (const bad of [
    "INSERT INTO people (id, name) VALUES ('c', 'OrbitKid')",
    "INSERT INTO people (id, name) VALUES ('c', '-nope')",
    "INSERT INTO people (id, name) VALUES ('c', 'no spaces')",
    "INSERT INTO programs (owner, name) VALUES ('nobody', 'x')",
    "INSERT INTO follows (person, follows) VALUES ('a', 'a')",
    "INSERT INTO comments (author, text) VALUES ('a', 'on nothing')",
    "INSERT INTO comment_votes (comment, person, vote) VALUES (1, 'a', 5)",
  ]) assert.throws(() => db.exec(bad), /constraint/i, bad);
});

test("deleting a program keeps its forks", () => {
  const db = open();
  db.exec("DELETE FROM programs WHERE id = 'p'");
  assert.equal(count(db, "files"), 0);
  assert.equal(count(db, "comments"), 0);
  assert.equal(count(db, "programs WHERE id = 'q' AND forked_from IS NULL"), 1);
});

test("deleting an account clears its comments but keeps the replies", () => {
  const db = open();
  db.exec("DELETE FROM people WHERE id = 'b'");
  assert.equal(count(db, "programs WHERE id = 'q'"), 0);
  assert.equal(count(db, "comments WHERE id = 1 AND author IS NULL AND text = '' AND deleted = 1"), 1);
  assert.equal(count(db, "comments WHERE id = 2 AND text = 'thanks'"), 1);
});
