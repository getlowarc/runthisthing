import { type Goal } from "../../src/goals.ts";

export default [
  ["Make it right for hot, warm and cold days", ({ got }) => (got as string[]).some(words => /^[^a-z]*hot[^a-z]*warm[^a-z]*cold[^a-z]*$/i.test(words.replace(/\b(?!hot|warm|cold)[a-z']+/gi, ""))),
    `find("number", "temp").map(name => [95, 70, 30].map(n => drawing(() => again({ [name]: n })).flat().filter(c => c[0] === "text").map(c => c[1]).join(" ")).join(" "))`],
] satisfies Goal[];
