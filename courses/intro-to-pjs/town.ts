import { like, optional, shapesOf, type Call, type Goal, type Ran, type Shape } from "../../src/goals.ts";

/** What each function draws at two spots, the second one 200 over and 100 down */
const at = (names: string) => `${names}.map(name => [[50, 60, 80], [250, 160, 80]].map(spot => drawing(() => mine[name](...spot)).flat()))`;
const house = at(`find("function", "drawHouse")`);
const drew = ({ got }: Ran) => (got as Call[][][]).map(two => two.map(shapesOf));
/** Whether every part of it moves along */
const movesAll = ([a, b]: Shape[][]) => a!.length > 0 && a!.length === b!.length && a!.every((s, i) => Math.abs(b![i]!.x - s.x - 200) <= 3 && Math.abs(b![i]!.y - s.y - 100) <= 3);
/** Whether it gets used four times, or in a loop */
const usedALot = (code: string, name: string) => code.split(new RegExp(`(?<!function\\s+)\\b${name}\\s*\\(`)).length > 4 || new RegExp(`\\b(for|while)\\b[^]*\\b${name}\\s*\\(`).test(code);

export default [
  ["Give the house a roof and a door, inside drawHouse", ran => drew(ran).some(([a]) => a!.length >= 3), house],
  ["Use x and y for every part of the house, so it all moves together", ran => drew(ran).some(two => two[0]!.length >= 3 && movesAll(two)), house],
  ["Draw at least four houses with drawHouse", ({ code, shapes, got }) => (got as string[]).some(name => usedALot(code, name))
    || shapes.some(s => s.w >= 40 && s.w < 200 && shapes.filter(other => other.kind === s.kind && other.w === s.w && other.h === s.h).length >= 4), `find("function", "drawHouse").filter(name => name === "drawHouse" || drawing(() => mine[name](50, 60, 80)).flat().filter(c => /^(rect|triangle|quad|ellipse)$/.test(c[0])).length >= 3)`],
  ["Write another function that draws a tree at the x and y you give it", ran => { const [named, ...all] = ran.got as [boolean, ...Call[][][]]; const each = drew({ ...ran, got: all }); return each.some(movesAll) && each.filter(([a]) => a!.length).length >= (named ? 1 : 2); },
    `["drawHouse" in mine, ...${at(`find("function").filter(name => name !== "drawHouse")`)}]`],
  ["Write a function that returns 4 people for each house, so 3 houses is 12", ({ got }) => (got as unknown[]).some(all => like(all, [12, 0, 40])), `find("function", "people").map(name => { let all; drawing(() => { all = [3, 0, 10].map(n => mine[name](n)); }); return all; })`],
  ["Use text to write how many people live in your town", ({ words }) => words.some(w => /\d/.test(w))],
  optional("Give drawHouse a third number for its size, like drawHouse(40, 220, 80)", ({ got }) => (got as Call[][][]).some(two => { const [a, b] = two.map(shapesOf); return a!.length > 0 && b!.length > 0 && b![0]!.w > a![0]!.w * 1.5; }),
    `find("function", "drawHouse").map(name => [40, 160].map(size => drawing(() => mine[name](50, 60, size)).flat()))`),
  optional("Use random, so your town is different every time it runs", ({ got }) => { const [a, b] = got as string[]; return a !== b; }, "[1, 2].map(() => JSON.stringify(drawing(() => again())))"),
] satisfies Goal[];
