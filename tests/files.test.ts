import assert from "node:assert/strict";
import { test } from "node:test";
import { add, list, move, movePath, nameError, nameOf, parentOf, remove } from "../src/client/editor/files.ts";

const files = new Map([["index.html", "hi"], ["js/game.js", "1"], ["js/lib/b10.js", ""], ["js/lib/b2.js", ""], ["jsx.txt", ""]]);

test("paths", () => {
  assert.equal(parentOf("a/b/"), "a/");
  assert.equal(parentOf("a.js"), "");
  assert.equal(nameOf("a/b/"), "b");
  assert.equal(nameOf("a/b.js"), "b.js");
});

test("list puts folders first and sorts numbers", () => {
  assert.deepEqual(list(files, ""), ["js/", "index.html", "jsx.txt"]);
  assert.deepEqual(list(files, "js/lib/"), ["js/lib/b2.js", "js/lib/b10.js"]);
});

test("moving a folder takes what's inside and nothing else", () => {
  const moved = move(files, "js/", "src/");
  assert.equal(moved.get("src/game.js"), "1");
  assert.ok(moved.has("src/lib/b2.js"));
  assert.ok(moved.has("jsx.txt"));
  assert.equal(movePath("jsx.txt", "js/", "src/"), "jsx.txt");
  assert.equal(files.size, 5);
});

test("folders stay when they're empty", () => {
  const gone = remove(remove(files, "js/lib/"), "js/game.js");
  assert.deepEqual(list(gone, ""), ["js/", "index.html", "jsx.txt"]);
  assert.deepEqual(list(remove(gone, "js/"), ""), ["index.html", "jsx.txt"]);
});

test("names", () => {
  assert.equal(nameError(files, "", "new.js"), undefined);
  assert.equal(nameError(files, "", "a/b/new.js"), undefined);
  assert.equal(nameError(files, "", "constructor"), undefined);
  assert.equal(nameError(files, "", "Index.html", "index.html"), undefined);
  for (const bad of ["", " ", "..", "../x", "a//b", "a:b", "INDEX.html", "js", "index.html/x"]) assert.ok(nameError(files, "", bad), bad);
  assert.ok(nameError(add(files, "empty/"), "", "empty"));
});
