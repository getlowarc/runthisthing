import { like, optional, type Goal, type Ran } from "../../src/goals.ts";

/** Whether every part of it moves along when it's drawn 200 over and 100 down */
const movesAll = ({ drew }: Ran) => drew.length > 0 && drew.length % 2 === 0 && drew.slice(0, drew.length / 2).every((a, i) => {
  const b = drew[drew.length / 2 + i]!;
  return Math.abs(b.x - a.x - 200) <= 3 && Math.abs(b.y - a.y - 100) <= 3;
});
const two = (name: string) => `${name}(50, 60, 80); ${name}(250, 160, 80)`;
const loops = /\b(for|while)\b[^]*\bdrawHouse\s*\(/;

export default [
  ["Give the house a roof and a door", ({ drew }) => drew.length >= 3, "drawHouse(50, 60, 80)"],
  ["Make the whole house go where it's told", ran => movesAll(ran) && ran.drew.length >= 6, two("drawHouse")],
  ["Put in at least four houses", ({ code }) => (code.match(/(?<!function\s+)\bdrawHouse\s*\(/g) ?? []).length >= 4 || loops.test(code)],
  ["Make drawTree draw a tree where it's told", movesAll, two("drawTree")],
  ["Make people give back 4 for every house", ({ got }) => like(got, [12, 0, 40]), "[people(3), people(0), people(10)]"],
  ["Write how many people live there", ({ words }) => words.some(w => /\d/.test(w))],
  optional("Add a size to drawHouse, after x and y", ({ drew }) => drew.length >= 2 && drew.length % 2 === 0 && drew[drew.length / 2]!.w > drew[0]!.w * 1.5, "drawHouse(50, 60, 40); drawHouse(50, 60, 160)"),
  optional("Make something random every time it runs", ({ drewFrames: [a, b] }) => !!a && JSON.stringify(a) !== JSON.stringify(b), "again(); again()"),
] satisfies Goal[];
