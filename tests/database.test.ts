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
    INSERT INTO blobs (id, packed, data) VALUES (1, 0, x'7b7d');
    UPDATE programs SET code = 1 WHERE id = 'p';
    INSERT INTO comments (id, program, author, text) VALUES (1, 'p', 'b', 'nice');
    INSERT INTO comments (id, program, parent, author, text) VALUES (2, 'p', 1, 'a', 'thanks');
  `);
  return db;
}
const count = (db: DatabaseSync, from: string) => db.prepare(`SELECT count(*) AS n FROM ${from}`).get()!.n;

test("remaking comments keeps everything in them", () => {
  const db = new DatabaseSync(":memory:"), run = (from: string, to: string) => { for (const file of readdirSync(folder).sort()) if (file >= from && file < to) db.exec(readFileSync(new URL(file, folder), "utf8")); };
  run("0", "0035");
  db.exec(`
    INSERT INTO people (id, name) VALUES ('a', 'orbitkid'), ('b', 'mossy');
    INSERT INTO programs (id, owner, name) VALUES ('p', 'a', 'Space Dodge');
    INSERT INTO comments (id, program, parent, author, text, pinned) VALUES (1, 'p', NULL, 'b', 'nice', 1), (2, 'p', 1, 'a', 'thanks', 0), (9, 'p', NULL, 'a', 'gone', 0);
    DELETE FROM comments WHERE id = 9;
    INSERT INTO comment_votes VALUES (1, 'a', 1);
    INSERT INTO muted_threads VALUES ('b', 1);
  `);
  const all = () => ["SELECT id, program, post, parent, author, text, created, edited, pinned, locked, deleted FROM comments", "SELECT * FROM comment_votes", "SELECT * FROM muted_threads"].map(sql => db.prepare(sql).all());
  const before = all();
  run("0035", "0036");
  assert.deepEqual(all(), before);
  assert.deepEqual([db.prepare("PRAGMA foreign_key_check").all(), db.prepare("SELECT name FROM sqlite_schema WHERE sql LIKE '%\\_new%' ESCAPE '\\'").all()], [[], []]);
  assert.equal(db.prepare("INSERT INTO comments (lesson, text) VALUES ('x.y', 'hi') RETURNING id").get()!.id, 10);
  db.exec("DELETE FROM comments WHERE id = 1");
  assert.deepEqual([count(db, "comments"), count(db, "comment_votes"), count(db, "muted_threads")], [1, 0, 0]);
  assert.throws(() => db.exec("INSERT INTO comments (text) VALUES ('nowhere')"));
  assert.throws(() => db.exec("INSERT INTO comments (program, lesson, text) VALUES ('p', 'x.y', 'both')"));
});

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
  assert.equal(count(db, "blobs"), 0);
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

test("programs from before blobs come through the same", () => {
  const db = new DatabaseSync(":memory:"), all = readdirSync(folder).sort(), run = (names: string[]) => names.forEach(f => db.exec(readFileSync(new URL(f, folder), "utf8")));
  run(all.filter(f => f < "0020"));
  const pictures = [1, 2, 3, 3000].map(n => Buffer.from(Array.from({ length: n }, (_, i) => i * 7 % 256)));
  db.exec(`INSERT INTO people (id, name) VALUES ('a', 'orbitkid');
    INSERT INTO programs (id, owner, name) VALUES ('p0', 'a', 'x'), ('p1', 'a', 'x'), ('p2', 'a', 'x'), ('p3', 'a', 'x');
    INSERT INTO files (program, path, text) VALUES ('p0', 'a.js', 'hi "é" \\n' || char(10)), ('p0', 'b/', ''), ('p1', 'a.js', 'hi "é" \\n' || char(10)), ('p1', 'b/', ''), ('p2', 'c', 'mine');
    INSERT INTO fork_bases (program, files) SELECT 'p1', json_group_object(path, text) FROM files WHERE program = 'p0';
    INSERT INTO suggestions (program, fork, person, note, files, created, updated) VALUES ('p0', 'p2', 'a', 'x', '{"c":"mine"}', 1, 1)`);
  pictures.forEach((jpeg, i) => db.prepare("INSERT INTO thumbnails (program, jpeg) VALUES (?, ?)").run("p" + i, jpeg.toString("base64")));
  run(all.filter(f => f >= "0020"));
  const get = (sql: string) => Buffer.from(db.prepare(`SELECT data FROM blobs WHERE id = (${sql})`).get()!.data as Uint8Array);
  const code = { "a.js": 'hi "é" \\n\n', "b/": "" };
  for (const sql of ["SELECT code FROM programs WHERE id = 'p0'", "SELECT code FROM programs WHERE id = 'p1'", "SELECT forked_code FROM programs WHERE id = 'p1'"]) assert.deepEqual(JSON.parse(get(sql).toString()), code);
  assert.deepEqual(JSON.parse(get("SELECT code FROM suggestions").toString()), { c: "mine" });
  pictures.forEach((jpeg, i) => assert.deepEqual(get(`SELECT picture FROM programs WHERE id = 'p${i}'`), jpeg));
  assert.equal(count(db, "blobs"), 6); // two codes, four pictures
  db.exec("DELETE FROM people");
  assert.equal(count(db, "blobs"), 0);
});
