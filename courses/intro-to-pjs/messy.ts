import { type Goal } from "../../src/goals.ts";

export default [
  ["Get rid of the trail", ({ calls, frames }) => frames.length > 1 && (calls.filter(c => c[0] === "background").length > 1 || frames.at(-1)!.some(s => s.w >= 380 && s.h >= 380))],
] satisfies Goal[];
