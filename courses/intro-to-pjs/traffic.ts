import { type Goal } from "../../src/goals.ts";

export default [
  ["Make every car drive", ({ drewFrames }) => {
    const last = drewFrames.at(-1)!, drove = drewFrames[0]!.filter((s, i) => s.w < 380 && last[i] && last[i].x > s.x);
    return new Set(drove.map(s => Math.round(s.y / 40))).size >= 3; // one in each lane
  }, "again({}, 5)"],
] satisfies Goal[];
