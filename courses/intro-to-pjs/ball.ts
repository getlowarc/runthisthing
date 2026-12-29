import { type Goal } from "../../src/goals.ts";

export default [
  ["Make the ball show up", ({ shapes }) => shapes.some(s => s.kind === "ellipse" && s.w > 0)],
] satisfies Goal[];
