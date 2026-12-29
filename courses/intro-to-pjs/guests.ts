import { type Goal } from "../../src/goals.ts";

export default [
  ["Write all four names, and nobody else", ({ words, got }) => {
    const names = got as string[], all = words.join(" ");
    return names.length >= 4 && names.every(name => all.includes(name)) && !/undefined|null/.test(all);
  }, "guests"],
] satisfies Goal[];
