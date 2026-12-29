import { type Goal } from "../../src/goals.ts";

export default [
  ["Put rungs all the way down", ({ shapes }) => {
    const ys = shapes.filter(s => s.w > 100 && s.w < 300 && s.h < 40).map(s => s.y).sort((a, b) => a - b);
    return ys[0]! < 90 && ys.at(-1)! > 320 && ys.every((y, i) => !i || y - ys[i - 1]! <= 70);
  }],
] satisfies Goal[];
