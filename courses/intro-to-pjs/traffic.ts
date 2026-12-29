import { type Goal } from "../../src/goals.ts";

export default [
  ["Make every car drive", ({ got }) => {
    const xs = got as number[][], last = xs.at(-1)!;
    return last.length >= 3 && last.every((x, i) => x > xs[0]![i]!);
  }, `again({}, 5, "cars.map(car => car.x)")`],
] satisfies Goal[];
