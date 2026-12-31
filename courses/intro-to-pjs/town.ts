import { like, optional, type Goal, type Ran } from "../../src/goals.ts";

/** Whether every part of it moves along when it's drawn 200 over and 100 down */
const movesAll = ({ drew }: Ran) => drew.length > 0 && drew.length % 2 === 0 && drew.slice(0, drew.length / 2).every((a, i) => {
  const b = drew[drew.length / 2 + i]!;
  return Math.abs(b.x - a.x - 200) <= 3 && Math.abs(b.y - a.y - 100) <= 3;
});
const two = (name: string) => `${name}(50, 60, 80); ${name}(250, 160, 80)`;
const loops = /\b(for|while)\b[^]*\bdraw_?house\s*\(/i;

export default [
  ["Give the house a roof and a door, inside drawHouse", ({ drew }) => drew.length >= 3, "drawHouse(50, 60, 80)"],
  ["Use x and y for every part of the house, so it all moves together", ran => movesAll(ran) && ran.drew.length >= 6, two("drawHouse")],
  ["Draw at least four houses with drawHouse", ({ code }) => (code.match(/(?<!function\s+)\bdraw_?house\s*\(/gi) ?? []).length >= 4 || loops.test(code)],
  ["Write a drawTree(x, y) function that draws a tree at that spot", movesAll, two("drawTree")],
  ["Write a people(houses) function that returns 4 for each house, so people(3) is 12", ({ got }) => like(got, [12, 0, 40]), "[people(3), people(0), people(10)]"],
  ["Use text to write how many people live in your town", ({ words }) => words.some(w => /\d/.test(w))],
  optional("Give drawHouse a third number for its size, like drawHouse(40, 220, 80)", ({ drew }) => drew.length >= 2 && drew.length % 2 === 0 && drew[drew.length / 2]!.w > drew[0]!.w * 1.5, "drawHouse(50, 60, 40); drawHouse(50, 60, 160)"),
  optional("Use random, so your town is different every time it runs", ({ drewFrames: [a, b] }) => !!a && JSON.stringify(a) !== JSON.stringify(b), "again(); again()"),
] satisfies Goal[];
