import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import "../sandbox/blocks.js";
import { javascriptLanguage } from "@codemirror/lang-javascript";
import { move } from "../src/client/editor/files.ts";

test("blocks turn into PJS", () => {
  const all = globalThis as any;
  (0, eval)(readFileSync("node_modules/blockly/blockly.min.js", "utf8")); // the same one running programs load
  const { Blockly, javascript } = all;
  Blockly.utils.xml.injectDependencies(new (createRequire(import.meta.url)("jsdom").JSDOM)().window); // functions want a document
  const { build, gather } = all.setUpBlocks(Blockly, javascript.javascriptGenerator, javascript.Order, javascriptLanguage.parser, (files: Map<string, string>, to: string) => files.has(to) ? to : undefined);
  const make = (file: object, run?: boolean) => {
    return build(new Map([["a.blocks", JSON.stringify(file)]]), "a.blocks", run);
  };
  const code = (...blocks: object[]) => make({ blocks: { blocks } }).code;
  const n = (NUM: number) => ({ block: { type: "number", fields: { NUM } } }), fill = { type: "draw_fill", fields: { COLOR: "#ff0080" } };
  const math = (OP: string, A: object, B: object) => ({ block: { type: "math", fields: { OP }, inputs: { A, B } } });
  assert.equal(code({ type: "when_start", next: { block: fill } }), "fill(255, 0, 128);\n");
  assert.equal(code(fill), ""); // not under an event
  assert.equal(code({ type: "when_frame", next: { block: fill } }, { type: "when_frame", y: 99, next: { block: { type: "draw_no_outline" } } }), "draw = function() {\n    fill(255, 0, 128);\n    noStroke();\n};\n");
  assert.equal(code({ type: "when_key", fields: { KEY: "LEFT" }, next: { block: fill } }), "keyPressed = function() {\n    if (keyCode === LEFT) {\n        fill(255, 0, 128);\n    }\n};\n");
  assert.equal(code({ type: "when_start", next: { block: { type: "draw_line", inputs: { X1: math("*", math("+", n(1), n(2)), n(3)), Y1: math("-", n(5), math("-", n(3), n(-1))), X2: { block: { type: "random", inputs: { A: n(1), B: n(10) } } } } } } }), "line((1 + 2) * 3, 5 - (3 - -1), floor(random(1, 11)), 0);\n");
  assert.equal(code({ type: "when_click", next: { block: { type: "draw_text", inputs: { TEXT: { block: { type: "words", fields: { TEXT: 'a "b"\n' } } } } } } }).split("\n")[2], '    text("a \\"b\\"\\n", 0, 0);');

  const is = (type: string, fields = {}, inputs = {}) => ({ block: { type, fields, inputs } }), down = (KEY: string) => is("key_down", { KEY }), go = (next: object) => code({ type: "when_start", next });
  const get = (id: string) => is("variables_get", { VAR: { id } });
  const print = (TEXT: object) => is("print", {}, { TEXT });
  assert.equal(go(is("if", {}, { IF: is("not", {}, { A: is("and_or", { OP: "&&" }, { A: is("mouse_down"), B: is("compare", { OP: "<=" }, { A: is("mouse_x"), B: n(5) }) }) }), DO: print(is("mouse_y")) })), "if (!(mouseIsPressed && mouseX <= 5)) {\n    println(mouseY);\n}\n");
  assert.equal(go(is("if_else", {}, { DO: print(n(1)) })), "if (false) {\n    println(1);\n} else {\n}\n");
  assert.equal(go(is("repeat", {}, { TIMES: n(3), DO: is("repeat", {}, { TIMES: is("random", {}, { A: n(1), B: n(2) }) }) })), "for (let i = 0; i < 3; i++) {\n    for (let i = floor(random(1, 3)); i > 0; i--) {\n    }\n}\n");
  assert.equal(go(is("repeat_while", {}, { IF: down("") })), "while (keyIsPressed) {\n}\n");
  const count = (WAY: string, A: object, B: object, DO?: object) => is("count", { WAY, VAR: { name: "n", type: "" } }, { A, B, ...DO && { DO } });
  assert.equal(go(count("+", n(1), n(10), is("if", {}, { IF: is("mouse_down"), DO: is("stop") }))), "let n = 0;\n\nfor (n = 1; n <= 10; n++) {\n    if (mouseIsPressed) {\n        break;\n    }\n}\n");
  assert.equal(go(count("-", n(5), is("random", {}, { A: n(1), B: n(3) }))), "let n = 0;\n\nlet end = floor(random(1, 4));\nfor (n = 5; n >= end; n--) {\n}\n");
  assert.equal(go(is("if", {}, { DO: is("stop") })), "if (false) {\n}\n"); // not in a loop
  const does = (DO: string, A: object) => is("math_do", { DO }, { A });
  assert.equal(go(print(math("*", is("remainder", {}, { A: math("+", n(7), n(1)), B: n(3) }), does("sqrt", math("+", n(8), n(1)))))), "println(((7 + 1) % 3) * sqrt(8 + 1));\n");
  assert.equal(go(print(is("keep", {}, { A: is("distance", {}, { X1: is("mouse_x"), Y2: does("sin", n(90)) }), B: n(0), C: n(9) }))), "println(constrain(dist(mouseX, 0, 0, sin(90)), 0, 9));\n");
  const w = (TEXT: string) => is("words", { TEXT }), join = (A: object, B: object) => is("join", {}, { A, B });
  assert.equal(go(print(join(w("Score: "), math("+", n(1), n(2))))), 'println("Score: " + (1 + 2));\n');
  assert.equal(go(print(join(n(1), join(n(2), n(3))))), 'println(1 + ("" + 2 + 3));\n');
  // lists count from 1, and code counts from 0
  const dots = { LIST: { id: "d" } }, item = (AT: object) => is("list_get", dots, { AT });
  const withList = (next: object, run?: boolean) => make({ variables: [{ name: "dots", id: "d", type: "list" }, { name: "dot", id: "o" }], blocks: { blocks: [{ type: "when_start", next }] } }, run).code;
  assert.equal(withList(is("list_set", dots, { TO: { block: { type: "lists_create_with", extraState: { itemCount: 2 }, inputs: { ADD0: n(5), ADD1: w("a") } } } })), 'let dots = [];\n\ndots = [5, "a"];\n');
  assert.equal(withList(is("list_change", dots, { AT: is("list_length", dots), TO: item(n(1)) })), "let dots = [];\n\ndots[dots.length - 1] = dots[0];\n");
  assert.equal(withList(is("list_remove", dots, { AT: math("-", n(5), n(2)) })), "let dots = [];\n\ndots.splice(5 - 2 - 1, 1);\n");
  assert.match(withList(print(item(n(3))), true), /println\(dots\[\$at\(3, dots, ".+"\)\]\);/);
  assert.equal(withList(is("list_each", { ...dots, VAR: { id: "o" } }, { DO: is("list_add", dots, { ITEM: get("o") }) })), "let dot = 0;\nlet dots = [];\n\nfor (dot of dots.slice()) {\n    dots.push(dot);\n}\n");
  assert.equal(all.$at(2, [7, 8]), 1);
  for (const bad of [0, 3, 1.5, -1]) assert.throws(() => all.$at(bad, [7, 8], "x"), { block: "x" });
  // the rest of drawing, input and words
  const at = (DO: object, TURN: object = n(0), SIZE: object = n(100)) => is("draw_at", {}, { X: n(5), Y: n(6), TURN, SIZE, DO });
  assert.equal(go(at(is("draw_round_rect", {}, { W: n(9), R: n(3) }))), "pushMatrix();\ntranslate(5, 6);\n    rect(0, 0, 9, 0, 3);\npopMatrix();\n");
  assert.equal(go(is("repeat_while", {}, { DO: at(is("stop"), n(45), is("mouse_x")) })), "while (false) {\n    pushMatrix();\n    translate(5, 6);\n    rotate(45);\n    scale(mouseX / 100);\n        popMatrix();\n        break;\n    popMatrix();\n}\n");
  assert.equal(go(is("draw_see_through", { DO: "stroke", COLOR: "#ff0080" }, { OPACITY: n(50) })), "stroke(255, 0, 128, 127.5);\n");
  assert.equal(go(is("draw_numbers", { DO: "background" }, { R: n(1), B: n(3) })), "background(1, 0, 3);\n");
  assert.equal(go(print(math("*", is("mouse_moved", { WAY: "Y" }), is("timer")))), "println((mouseY - pmouseY) * (millis() / 1000));\n");
  assert.equal(code({ type: "when_start", next: print(is("timer")) }, { type: "when_mouse_up", next: is("timer_reset") }), "let timerStart = 0;\n\nprintln((millis() - timerStart) / 1000);\n\nmouseReleased = function() {\n    timerStart = millis();\n};\n");
  assert.equal(go(print(math("+", is("words_length", {}, { TEXT: w("abc") }), is("words_length", {}, { TEXT: join(w("a"), n(1)) })))), 'println("abc".length + String("a" + 1).length);\n');
  assert.equal(go(print(is("words_letter", {}, { AT: is("mouse_x"), TEXT: is("words_letter", {}, { AT: n(2), TEXT: w("abc") }) }))), 'println("abc".charAt(1).charAt(mouseX - 1));\n');
  assert.equal(go(print(is("words_contain", {}, { TEXT: n(12), PART: w("1") }))), 'println(String(12).includes("1"));\n');
  assert.equal(code({ type: "when_key_up", fields: { KEY: "UP" }, next: print(down("LEFT")) }), "let keys = {};\n\nkeyPressed = function() {\n    keys[keyCode] = true;\n};\n\nkeyReleased = function() {\n    keys[keyCode] = false;\n    if (keyCode === UP) {\n        println(keys[LEFT]);\n    }\n};\n");
  // held keys work next to a key event
  assert.equal(code({ type: "when_frame", next: is("if", {}, { IF: down("LEFT") }) }, { type: "when_key", fields: { KEY: "" }, next: print(n(1)) }),
    "let keys = {};\n\ndraw = function() {\n    if (keys[LEFT]) {\n    }\n};\n\nkeyPressed = function() {\n    keys[keyCode] = true;\n    println(1);\n};\n\nkeyReleased = function() {\n    keys[keyCode] = false;\n};\n");

  // names our code uses get changed, and a function's inputs are its own
  const params = [{ name: "size", id: "s" }];
  const { code: text, blocks } = make({
    variables: [{ name: "fill", id: "f" }, { name: "width", id: "w" }, { name: "size", id: "s" }],
    blocks: { blocks: [
      { type: "when_start", id: "start", next: { block: { type: "variables_set", id: "set", fields: { VAR: { id: "f" } }, inputs: { VALUE: n(2) }, next: { block: { type: "math_change", id: "change", fields: { VAR: { id: "w" } }, inputs: { DELTA: get("f") }, next: { block: { type: "procedures_callnoreturn", id: "call", extraState: { name: "draw", params: ["size"] }, inputs: { ARG0: n(9) } } } } } } } },
      { type: "procedures_defnoreturn", id: "def", fields: { NAME: "draw" }, extraState: { params }, inputs: { STACK: { block: { type: "print", id: "print", inputs: { TEXT: get("s") } } } } },
      { type: "procedures_defreturn", id: "back", fields: { NAME: "twice" }, inputs: { RETURN: n(4) } },
    ] },
  });
  assert.equal(text, "let fill2 = 0;\nlet width = 0;\n\nlet draw2 = function(size) {\n    println(size);\n};\n\nlet twice = function() {\n    return 4;\n};\n\nfill2 = 2;\nwidth += fill2;\ndraw2(9);\n");
  const from = (line: string) => blocks[text.split("\n").indexOf(line)].id;
  assert.deepEqual(["    println(size);", "    return 4;", "fill2 = 2;", "width += fill2;", "draw2(9);"].map(from), ["print", "back", "set", "change", "call"]);
  // importing
  const file = (blocks: object[], variables: object[] = []) => JSON.stringify({ variables, blocks: { blocks } });
  const def = (id: string, NAME: string, params: string[], DO: object, back = "no") => ({ type: `procedures_def${back}return`, id, fields: { NAME }, extraState: { params: params.map(name => ({ name, id: "p" + name })) }, inputs: { STACK: DO } });
  const call = (name: string, params: string[], inputs = {}, id?: string) => ({ type: "procedures_callnoreturn", extraState: { name, params, id }, inputs }), take = (FILE: string) => ({ type: "import", id: "i" + FILE, fields: { FILE } });
  const score = { type: "math_change", fields: { VAR: { id: "s" } }, inputs: { DELTA: n(1) } };
  const files = new Map([
    ["main.blocks", file([take("lib/a.blocks"), { type: "when_start", next: { block: call("jump", ["x", "y"], { ARG0: n(1), ARG1: n(2) }, "j") } }, { type: "when_frame", id: "f", next: { block: { ...score, id: "main" } } }], [{ name: "score", id: "s" }])],
    // it's called hop now, x is left, and there's a new one in the middle
    ["lib/a.blocks", file([take("main.blocks"), def("j", "hop", ["left", "z", "y"], { block: fill }), { type: "when_frame", y: 99, next: { block: { ...score, id: "a" } } }], [{ name: "score", id: "s" }])],
  ]);
  const both = build(files, "main.blocks", true), lines = both.code.split("\n");
  assert.equal(both.code, "let score = 0;\n\nlet hop = function(left, z, y) {\n    fill(255, 0, 128);\n};\n\nhop(1, 0, 2);\n\ndraw = function() {\n    score += 1;\n    score += 1;\n};\n");
  assert.deepEqual([both.blocks[lines.indexOf("    score += 1;")], both.blocks[lines.lastIndexOf("    score += 1;")]], [{ file: "lib/a.blocks", id: "a" }, { file: "main.blocks", id: "main" }]);
  assert.throws(() => build(new Map([["m.blocks", file([take("no.blocks")])]]), "m.blocks", true), { message: "There's no file called no.blocks.", file: "m.blocks", block: "ino.blocks" });
  assert.equal(build(new Map([["m.blocks", file([take("no.blocks")])]]), "m.blocks").code, 'import "no.blocks";\n');
  assert.throws(() => build(new Map([["m.blocks", file([take("b.blocks")])], ["b.blocks", "{"]]), "m.blocks", true), { message: "b.blocks has a mistake in it.", file: "b.blocks" });
  const twice = new Map([["m.blocks", file([take("b.blocks"), def("1", "Jump", [], { block: fill })])], ["b.blocks", file([def("1", "jump", [], { block: fill })])]]);
  assert.throws(() => build(twice, "m.blocks", true), { message: "There's already a function called Jump in b.blocks.", file: "m.blocks", block: "1" });
  assert.deepEqual(JSON.parse(move(files, "lib/", "stuff/").get("main.blocks")!).blocks.blocks[0].fields, { FILE: "stuff/a.blocks" });
  // importing code
  const code2 = `import "b.pjs"; var score = 5, keys = {}; let { deep } = {};
    function star(x, { y }, size = 2) { [1].map(n => { return n; }); return; }
    var far = (a) => a * 2; twice = function(n) { if (n) return 1; }; var Player = function() {};
    draw = function() {};`;
  const withCode = (blocks: object[], main = "m.blocks", run = true) => build(new Map([[main, file([take("p.pjs"), ...blocks], [{ name: "score", id: "s" }])], ["p.pjs", code2], ["b.pjs", 'import "p.pjs"; function deeper() {}']]), main, run).code;
  assert.equal(withCode([{ type: "when_frame", next: { block: { ...score, next: { block: call("star", ["x"], { ARG0: n(7) }) } } } }, { type: "when_start", next: { block: { type: "if", inputs: { IF: down("LEFT"), DO: { block: call("deeper", []) } } } } }]),
    'let _keys = {};\n\nimport "p.pjs";\n\nif (_keys[LEFT]) {\n    deeper();\n}\n\nlet draw2 = draw;\ndraw = function() {\n    draw2();\n    score += 1;\n    star(7, 0, 0);\n};\n\nkeyPressed = function() {\n    _keys[keyCode] = true;\n};\n\nkeyReleased = function() {\n    _keys[keyCode] = false;\n};\n');
  assert.match(withCode([], "a/m.blocks"), /^import "\/p.pjs";/);
  assert.deepEqual(gather(new Map([["p.pjs", code2]]), "p.pjs")[0].functions.map((f: any) => [f.name, f.params.join(), f.back]), [["star", "x,input,size", false], ["far", "a", true], ["twice", "n", true]]);
  assert.throws(() => withCode([def("9", "Star", [], { block: fill })]), { message: "There's already a function called Star in p.pjs.", block: "9" });
  assert.throws(() => withCode([def("9", "deep", [], { block: fill })]), { message: "There's already something called deep in p.pjs.", block: "9" });
});
