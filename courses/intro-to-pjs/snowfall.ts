import { optional, type Goal, type Ran } from "../../src/goals.ts";

const played = ({ got }: Ran) => got as number[][], start = "if (i === 0) flakes.forEach(f => f.y = 100); flakes.map(f => f.y)";
/** How far each one fell in the second frame. They all start at the same height */
const fell = (ran: Ran) => { const [, a, b] = played(ran); return a!.map((y, i) => b![i]! - y); };

export default [
  ["Put at least 30 flakes in the list", ({ got }) => Number(got) >= 30, "flakes.length"],
  ["Make every flake fall", ran => fell(ran).length > 0 && fell(ran).every(n => n > 0), `again({}, 3, "${start}")`],
  ["Send each flake back to the top when it gets to the bottom", ran => { const last = played(ran).at(-1)!; return last.length > 0 && last.every(y => y < 300); }, `again({}, 3, "if (i === 1) flakes.forEach(f => f.y = 900); flakes.map(f => f.y)")`],
  ["Give the flakes different speeds", ran => new Set(fell(ran).map(n => n.toFixed(2))).size >= 3, `again({}, 3, "${start}")`],
  optional("Make the flakes different sizes", ({ drewFrames }) => new Set((drewFrames[0] ?? []).filter(s => s.w < 60).map(s => s.w.toFixed(1))).size >= 6, "again()"),
  optional("Add another flake when you click", ({ got }) => { const n = got as number[]; return n[1]! > n[0]!; }, `again({}, 2, "if (i === 1) { mouseX = 200; mouseY = 100; (mouseClicked || mousePressed || mouseReleased)(); } flakes.length")`),
] satisfies Goal[];
