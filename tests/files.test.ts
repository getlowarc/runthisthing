import { EditorState } from "@codemirror/state";
import { indentOf } from "../src/client/editor/indent.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInThisContext } from "node:vm";
import { javascriptLanguage } from "@codemirror/lang-javascript";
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

test("indent lines", () => {
  const of = (doc: string, n: number) => indentOf(EditorState.create({ doc }), n);
  const doc = "a\n  b\n\n    c\n\nd\n\te\n      ";
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(n => of(doc, n)), [0, 2, 2, 4, 0, 0, 4, 6]);
});

test("webpages: endless loops", () => {
  const checkLoops = runInThisContext("(() => {" + readFileSync("sandbox/pjs.js", "utf8") + ";return checkLoops})()");
  const check = (code: string): string => checkLoops(code, javascriptLanguage.parser);
  let n = 0;
  (globalThis as any).$slow = () => ++n > 500;
  for (const code of ["while (true);", "for (;;) {}", "do ; while (true)", "while (1) while (1) ;", "while (1) { try { while (1); } catch {} }"]) {
    n = 0;
    assert.throws(() => new Function(check(code))(), /too long/, code);
  }
  delete (globalThis as any).$slow; // like in a worker
  assert.equal(new Function(check("let a = 0;\nfor (let i = 0; i < 9; i++) a += i\nreturn a"))(), 36);
  assert.equal(check("a;\nwhile (1)\n  b()\nc").split("\n").length, 4);
  for (const same of ["let a = 1;", "while (1 {", '{"for": 1}']) assert.equal(check(same), same);
});

test(".pjs programs: endless loops and imports", () => {
  const joinFiles = runInThisContext(readFileSync("sandbox/pjs.js", "utf8") + ";joinFiles");
  const join = (files: Record<string, string>, main = "main.pjs") => joinFiles(new Map(Object.entries(files)), main, javascriptLanguage.parser);
  const add = (code: string) => join({ "main.pjs": code });
  const ends = (code: string) => {
    let n = 0;
    try { new Function("$slow", "$Error", add(code).code)(() => ++n > 500, Error); return true; } catch (e: any) { return !/too long/.test(e.message); }
  };
  for (const code of ["while (true);", "for (;;);", "for (;;) {}", "do ; while (true)", "do { } while (1);", "while (1) while (1) ;", "a: while (1) { continue a; }", "var f = () => { for (;;) 1; }; f()", "if (1) while (1) if (0) 1; else 2; else 3"]) assert.equal(ends(code), false, code);
  for (const code of ["for (var i = 0; i < 9; i++) i;", "for (const v of [1, 2]) { v; }", "for (var k in { a: 1 }) if (k) break; else continue;", "var a = `while (1) ;`; // while (1) ;", "for (let i = 0; i < 3; i++)\n  for (let j = 0; j < 3; j++)\n    i + j"]) assert.equal(ends(code), true, code);
  assert.equal(add("a;\nwhile (1)\n  b()\nc").code.split("\n").length, 4);
  assert.deepEqual(add("a;\nvar b = ;").wrong, { file: "main.pjs", line: 2 });

  const files = { "main.pjs": `var a = 1;\nimport "lib/b.pjs"; a += b;\nimport "./lib/b.pjs";\nout(a);`, "lib/b.pjs": `import '../c.js';\nvar b = c * 10;`, "c.js": `import "main.pjs";\nlet c = 2;` };
  let got = 0;
  const { code, where } = join(files);
  new Function("out", code)((n: number) => got = n);
  assert.equal(got, 21);
  const lineOf = (text: string) => where(code.slice(0, code.indexOf(text)).split("\n").length);
  assert.deepEqual([lineOf("var a"), lineOf("a += b"), lineOf("var b"), lineOf("let c"), lineOf("out(a)")], [["main.pjs", 1], ["main.pjs", 2], ["lib/b.pjs", 2], ["c.js", 2], ["main.pjs", 4]].map(([file, line]) => ({ file, line })));
  assert.throws(() => join({ "main.pjs": `a;\nimport "gone.pjs";` }), { file: "main.pjs", line: 2, message: "There's no file called gone.pjs." });
  assert.deepEqual([add("size(400, 400, P3D);").is3D, add("// size(1, 1, P3D)\nsize(400, 400);").is3D], [true, false]);
});
