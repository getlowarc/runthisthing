import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { EditorState, type Extension } from "@codemirror/state";
import { slide, spotAt, starterAt, swap } from "../src/client/editor/spots.ts";
import { LanguageSupport, StreamLanguage } from "@codemirror/language";
import { lua as luaMode } from "@codemirror/legacy-modes/mode/lua";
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

test("colors and numbers under the cursor", () => {
  // | is the cursor
  const on = (code: string, language: Extension = javascript()) => {
    const doc = code.replace("|", ""), state = EditorState.create({ doc, selection: { anchor: code.indexOf("|") }, extensions: language }), got = spotAt(state);
    return got && `${got.kind} ${doc.slice(got.from, got.to)}`;
  };
  for (const [code, want] of [
    ["x; fill(20,| 191, 150);", "args fill(20, 191, 150)"], ["p.stroke(1, 2, 3, 4|)", "args stroke(1, 2, 3, 4)"], ["fill(|0);", "args fill(0)"], ["background(9, 50|)", "args background(9, 50)"],
    ["fill(300|, 1, 1)", "number 300"], ["fill(|x, 1, 1)", undefined], ["[].fill(0|)", "number 0"], ["refill(1|, 2, 3)", "number 1"], ["colorMode(HSB); fill(1|, 2, 3)", "args fill(1, 2, 3)"], ["colorMode(HSB, 360, 100, 100); fill(300|, 1, 1)", "args fill(300, 1, 1)"], ["colorMode(RGB, 1); fill(1|, 0.5, 0)", "args fill(1, 0.5, 0)"], ["colorMode(RGB, 1); fill(2|, 0.5, 0)", "number 2"], ["colorMode(HSL); fill(1|, 2, 3)", "number 1"], ["colorMode(which); fill(1|, 2, 3)", "number 1"],
    ['a = "#ff|0000"', "hex #ff0000"], ['a = "#f0|f8"', "hex #f0f8"], ["class A { #add| }", undefined], ['a = "rgba(1, 2, 3, .5|)"', "rgb rgba(1, 2, 3, .5)"],
    ["x = -|5", "number -5"], ["f(-5|)", "number -5"], ["x - 5|", "number 5"], ["x-5|", "number 5"], ["return -5|", "number -5"], ["x = 1.25|", "number 1.25"], ["x1|", undefined], ["0x|ff", undefined], ["1e|5", undefined], ['"5|"', undefined], ["// 5|", undefined],
  ]) assert.equal(on(code!), want, code);
  for (const [code, want] of [
    ["a { color: #fff| }", "hex #fff"], ["#add| { }", undefined], ["a { color: hsl(120|deg 50% 50% / 20%) }", "hsl hsl(120deg 50% 50% / 20%)"], ["a { color: rgb(1 2 3|) }", "rgb rgb(1 2 3)"], ["a { width: 10|px }", "number 10"], ["a { left: -1.5px| }", "number -1.5"],
  ]) assert.equal(on(code!, css()), want, code);
  assert.equal(on('<a href="#add|">', html()), undefined);
  for (const [code, want] of [
    ["RED = (255, 0|, 0)", "args (255, 0, 0)"], ["s.fill((1, 2, 3|))", "args (1, 2, 3)"], ["range(1|, 2, 3)", "number 1"], ["Rect((1|, 2, 3, 4))", "number 1"], ["pygame.Color(1, 2, 3|)", "args Color(1, 2, 3)"],
  ]) assert.equal(on(code!, python()), want, code);

  const lua = new LanguageSupport(StreamLanguage.define(luaMode));
  for (const [code, want] of [
    ["love.graphics.setColor(1, 0.8|, 0)", "unit setColor(1, 0.8, 0)"], ["setBackgroundColor(0, 0, .3, 1|)", "unit setBackgroundColor(0, 0, .3, 1)"], ["setColor({1|, 0, 0})", "unit setColor({1, 0, 0})"], ["setColor(255|, 0, 0)", "number 255"], ["x = -2.5|", "number -2.5"], ["-- 5|", undefined],
  ]) assert.equal(on(code!, lua), want, code);

  assert.deepEqual([slide("9", 3), slide("1.25", -30), slide("-1", 1), slide("0.1", 2), slide("3", -9, 0)], ["12", "0.95", "0", "0.3", "0"]);
  assert.deepEqual([swap("fill(1,  2, 3)", [7, 8, 9]), swap("hsl(1deg 2% 3% / .5)", [7, 8, 9, 0.2]), swap("fill(0)", [7, 8, 9, undefined]), swap("fill(0, 9)", [7, 8, 9, 5])], ["fill(7,  8, 9)", "hsl(7deg 8% 9% / 0.2)", "fill(7, 8, 9)", "fill(7, 8, 9, 5)"]);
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

test("shaders: files, loops and mistakes", () => {
  const { gatherGlsl, glslErrors } = runInThisContext("(() => {" + readFileSync("sandbox/glsl.js", "utf8") + ";return { gatherGlsl, glslErrors }})()");
  const gather = (files: Record<string, string>) => gatherGlsl("main.glsl", Object.entries(files));
  const loops = (text: string) => gather({ "main.glsl": text }).order[0].code.split("#line 1 0\n")[1];
  assert.equal(loops("#version 300 es\nvoid main() {}"), "\nvoid main() {}");
  assert.equal(loops("while (a(1) > 0) {}\nfor (;;) {}\nfor (float t = 0.0; t < f(2); t += h) {}\ndo {} while (x);"), "while (_more() && (a(1) > 0)) {}\nfor (;_more();) {}\nfor (float t = 0.0;_more() && ( t < f(2)); t += h) {}\ndo {} while (_more() && (x));");
  assert.equal(loops("while (x // it's )\n) {}"), "while (_more() && (x \n)) {}");
  for (const same of ["for (int i = 0; i < 9; i++) {}", "for (int i = 1; i <= STEPS; ++i) {}", "// while (x) y", "while (x"]) assert.equal(loops(same), same);

  // files that get read go first, even in a circle, and each file only gets included once
  const { order, problems } = gather({ "main.glsl": "uniform sampler2D a, b;\n#include \"lib/one.glsl\"\nend", "a.glsl": "uniform sampler2D a;", "b.glsl": "uniform highp sampler2D main;", "lib/one.glsl": "#include \"two.glsl\"\none", "lib/two.glsl": "#include \"../lib/one.glsl\"\ntwo" });
  assert.deepEqual(problems, []);
  assert.deepEqual(order.map((p: any) => p.path), ["a.glsl", "b.glsl", "main.glsl"]);
  assert.deepEqual([...order[2].reads], [["a", "a.glsl"], ["b", "b.glsl"]]);
  assert.equal(order[2].code.slice(order[2].code.indexOf("#line")), "#line 1 0\nuniform sampler2D a, b;\n#line 1 3\n#line 1 4\n\ntwo\n#line 2 3\none\n#line 3 0\nend");
  assert.deepEqual(gather({ "main.glsl": "// uniform sampler2D no;\n/* #include \"no\" */\nuniform sampler2D gone;\n#include \"x.glsl\"\n#include <y>" }).problems, [
    { file: "main.glsl", line: 3, message: "There's no gone.glsl to read." }, { file: "main.glsl", line: 4, message: "There's no x.glsl to include." }, { file: "main.glsl", line: 5, message: "Write it like #include \"noise.glsl\"." }]);

  const list = [["main.glsl"], ["b.glsl"]];
  assert.deepEqual(glslErrors("ERROR: 1:3: 'oops' : undeclared identifier\nERROR: 0:4: '' : syntax error\n\0", list), [{ file: "b.glsl", line: 3, message: "oops: undeclared identifier" }, { file: "main.glsl", line: 4, message: "syntax error" }]);
  assert.deepEqual(glslErrors("ERROR: -1:-1: '' : Missing main()\nERROR: Function f() is undefined", list), [{ message: "Missing main()" }, { message: "Function f() is undefined" }]);
  assert.deepEqual(glslErrors("Too many things\0", list), [{ message: "Too many things" }]);
});

test("typing the ( of a color fills one in", () => {
  const starter = (code: string, language: Extension) => starterAt(EditorState.create({ doc: code.replace("|", ""), selection: { anchor: code.indexOf("|") }, extensions: language }))?.join(")");
  const js = (code: string) => starter(code, javascript());
  for (const code of ["fill|", "function draw() {\n  background|\n}", "let sky = color|", "if (a) stroke|", "each(x => {\n  tint|\n});"]) assert.equal(js(code), "255, 0, 0);", code);
  for (const code of ["fill(color|);", "mix(\n  color|\n);", "let all = [color|", "fill| // red"]) assert.equal(js(code), "255, 0, 0)", code);
  for (const code of ["list.fill|", "noFill|", "function fill|", "class A {\n  fill|\n}", "// fill|", '"fill|"', "rect|"]) assert.equal(js(code), undefined, code);
  const lua = StreamLanguage.define(luaMode);
  assert.deepEqual([starter("love.graphics.setColor|", lua), starter("-- setColor|", lua), starter("fill|", lua)], ["1, 0, 0)", undefined, undefined]);
  assert.deepEqual([starter("import pygame\nscreen.fill|", python()), starter("grid.fill|", python())], ["(255, 0, 0))", undefined]);
  assert.deepEqual([starter("a {\n  color: rgb|\n}", css()), starter("a {\n  background: linear-gradient(hsl|\n}", css()), starter("a {\n  fill|\n}", css())], ["255, 0, 0);", "0, 100%, 50%)", undefined]);
});
