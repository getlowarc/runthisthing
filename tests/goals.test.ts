import assert from "node:assert/strict";
import test from "node:test";
import { allDone, check, isOn, like, moves, optional, pairsOf, says, shapesOf, theirNames, watch, type Goal, type Ran } from "../src/goals.ts";

test("goals see what a program drew, and errors keep their line", () => {
  const code = "fill(1, 2, 3);\nrect(10, 20, 30, 40);", watched = watch(new Map([[".main", "main.pjs"], ["main.pjs", code]]), []).get("main.pjs")!;
  assert.equal(watched.split("\n").length, 2);
  assert.ok(watched.endsWith(code));
  assert.deepEqual(shapesOf([["fill", 1, 2, 3], ["rect", 10, 20, 30, 40], ["noFill"], ["line", 0, 0, 10, 20], ["ellipse", null, 1, 1, 1]]), [
    { kind: "rect", x: 25, y: 40, w: 30, h: 40, fill: "1,2,3" }, { kind: "line", x: 5, y: 10, w: 10, h: 20, fill: "" }]);
  const [smile] = shapesOf([["arc", 200, 200, 100, 80, 0, 180]]);
  assert.deepEqual([smile!.x, smile!.y, smile!.w, smile!.h].map(Math.round), [200, 220, 100, 40]);
  const page = new Map([["index.html", "hi"]]);
  assert.equal(watch(page, []), page);
});

test("goals take anything close enough", () => {
  const at = (x: number, y: number, size: number) => shapesOf([["ellipse", x, y, size, size]])[0]!, eye = at(150, 170, 60);
  assert.equal(pairsOf([eye, at(255, 185, 45)]).length, 1);
  assert.deepEqual([at(250, 170, 15), at(250, 300, 60), at(160, 170, 60)].map(other => pairsOf([eye, other]).length), [0, 0, 0]); // too small, too low, on top
  assert.deepEqual([isOn(at(170, 180, 10), eye), isOn(at(250, 170, 10), eye)], [true, false]);
  for (const [a, b] of [[3.333, 10 / 3], ["7", 7], ["Game over!", "game  over"], [[1, "A"], [1.001, "a"]], [0, 0], ["", ""]]) assert.ok(like(a, b), `${a} is like ${b}`);
  for (const [a, b] of [[3, 4], [null, 0], [undefined, "undefined"], ["cat", "cats"], [[1], [1, 2]], ["", 0], [false, 0], [-5, 5]]) assert.ok(!like(a, b), `${a} isn't like ${b}`);
  const said = (...said: string[]) => ({ said }) as Ran;
  assert.deepEqual([says(said("Your score: 10"), 10), says(said("Your score: 100"), 10), says(said("Hello, World!"), "hello world")], [true, false, true]);
});

test("names can have other capitals", () => {
  for (const name of ["eyeSize", "eyesize", "EyeSize", "eye_size"]) assert.equal(theirNames("again({ eyeSize: 7 })", `// eyeSize\nvar x = 1, ${name} = 5;`), `again({ ${name}: 7 })`);
  assert.equal(theirNames("drawTree(50, 60); f.y", "function drawtree(x, Y) {}"), "drawtree(50, 60); f.y");
  for (const code of ["", "if (EYESIZE == 5) {}", "face.eyesize = 5", "var eyeSize = 5, eyesize = 6"]) assert.equal(theirNames("eyeSize", code), "eyeSize", code);
});

test("each goal gets what it asked for, and one that breaks isn't done", () => {
  const goals: Goal[] = [["a", ({ got }) => like(got, 5), "add(2, 3)"], ["b", ({ drew }) => drew.length === 1, "tree()"], ["c", moves], ["d", () => { throw 1; }], ["e", ({ code }) => /for/.test(code)]];
  const files = new Map([["main.pjs", "// for\nadd();"], ["README.md", "for"]]), ball = (x: number) => ["ellipse", x, 5, 5, 5] as const;
  assert.deepEqual([[true, false], [true, true], [false, true]].map(met => allDone([goals[0]!, optional("more", moves)], met)), [true, true, false]);
  const played: Goal[] = [["f", ({ drewFrames }) => drewFrames.length === 2 && moves({ frames: drewFrames } as Ran), "again({}, 2)"]];
  assert.deepEqual(check(played, files, [], { calls: [], tried: [{ got: [], drew: [["frame", 0], [...ball(5)], ["frame", 1], [...ball(9)]] }] }), [true]);
  assert.deepEqual(check(goals, files, []), [false, false, false, false, false]);
  assert.deepEqual(check(goals, files, [], { calls: [["frame", 1], [...ball(5)], ["frame", 2], [...ball(9)]], tried: [{ got: 5, drew: [] }, { got: null, drew: [["line", 0, 0, 5, 5]] }] }), [true, true, true, false, false]);
});
