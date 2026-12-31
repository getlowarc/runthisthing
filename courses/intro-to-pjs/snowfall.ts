import { optional, type Goal, type Ran } from "../../src/goals.ts";

/** How far down everything it draws is, in each frame. It can be made of words, like a taco */
const heights = (frames: number) => `drawing(() => again({}, ${frames})).map(frame => frame.filter(c => /^(ellipse|rect|triangle|quad|arc|line|text)$/.test(c[0])).map(c => c[c[0] === "text" ? 3 : 2])).filter(all => all.length)`;
/** How far each thing that's falling went in one frame */
const fell = ({ got }: Ran) => { const [a, b] = (got as number[][]).slice(-2); return a!.map((y, i) => b![i]! - y).filter(n => n > 0 && n < 60); };
const click = "if (i === 1) { mouseX = 200; mouseY = 100; (mouseClicked || mousePressed || mouseReleased)(); }";

export default [
  ["Make at least 30 flakes", ({ got }) => (got as number[]).some(n => n >= 30), `[...find("list", "flakes").map(name => mine[name].length), ${heights(1)}.at(-1).length]`],
  // some of what it draws could be houses, and a few could be on their way back to the top
  ["Make every flake fall", ran => { const n = fell(ran).length, all = (ran.got as number[][]).at(-1)!.length; return n >= 30 || n >= 5 && n >= all / 2; }, heights(3)],
  ["Send each flake back to the top when it gets to the bottom", ({ got }) => Number(got) >= 3, `const all = ${heights(600)}; all[0].filter((_, i) => all.some((ys, at) => at && all[at - 1][i] - ys[i] > 200)).length`],
  ["Give the flakes different speeds", ran => new Set(fell(ran).map(n => n.toFixed(2))).size >= 3, heights(3)],
  optional("Make the flakes different sizes", ({ drewFrames }) => new Set((drewFrames[0] ?? []).filter(s => s.w < 60).map(s => s.w.toFixed(1))).size >= 6, "again()"),
  optional("Add another flake when you click", ({ got }) => { const [before, after] = (got as number[]).slice(-2); return after! > before!; }, `drawing(() => again({}, 2, ${JSON.stringify(click)})).map(frame => frame.length)`),
] satisfies Goal[];
