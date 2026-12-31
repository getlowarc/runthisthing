import { like, type Goal } from "../../src/goals.ts";

const middles = `find("function", "middle").map(name => [[10, 20], [4, 8], [-5, 5], [100, 0]].map(two => mine[name](...two)))`;

export default [
  ["Make middle give back an answer", ({ got }) => (got as unknown[][]).some(all => all.every(n => typeof n === "number")), middles],
  ["Make it the right answer", ({ got }) => (got as unknown[][]).some(all => like(all, [15, 6, 0, 50])), middles],
] satisfies Goal[];
