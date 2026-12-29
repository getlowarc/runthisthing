import { type Goal } from "../../src/goals.ts";

export default [
  ["Make it right for hot, warm and cold days", ({ drewWords }) => /hot.*warm.*cold/i.test(drewWords.join(" ")) && drewWords.filter(w => /hot|warm|cold/i.test(w)).length === 3, "again({ temp: 95 }); again({ temp: 70 }); again({ temp: 30 })"],
] satisfies Goal[];
