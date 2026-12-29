import { type Goal } from "../../src/goals.ts";

const isYellow = (fill: string) => { const [r = 0, g = 0, b = 255] = fill.split(",").map(Number); return r >= 200 && g >= 150 && b <= 150; };

export default [
  ["Make the sun yellow", ({ shapes }) => shapes.some(s => s.kind === "ellipse" && isYellow(s.fill))],
] satisfies Goal[];
