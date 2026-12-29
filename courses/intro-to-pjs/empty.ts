import { type Goal } from "../../src/goals.ts";

export default [
  ["Put two fish in the water", ({ shapes }) => new Set(shapes.filter(s => s.kind === "ellipse" && s.w > 40).map(s => `${s.x},${s.y}`)).size >= 2],
] satisfies Goal[];
