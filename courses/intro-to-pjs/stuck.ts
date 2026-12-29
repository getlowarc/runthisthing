import { moves, type Goal } from "../../src/goals.ts";

export default [
  ["Make the car drive", ran => moves({ ...ran, frames: ran.drewFrames }), "again({}, 10)"],
] satisfies Goal[];
