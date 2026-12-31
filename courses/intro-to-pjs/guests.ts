import { type Goal } from "../../src/goals.ts";

export default [
  ["Write all four names, and nobody else", ({ words, got }) => {
    const all = words.join(" ");
    return (got as string[][]).some(names => names.length >= 4 && names.every(name => all.includes(name))) && !/undefined|null/.test(all);
  }, `find("list", "guests").map(name => mine[name])`],
] satisfies Goal[];
