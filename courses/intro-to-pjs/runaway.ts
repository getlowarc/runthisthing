import { type Goal } from "../../src/goals.ts";

export default [
  ["Make the ball bounce off both sides", ({ drewFrames }) => {
    const xs = drewFrames.map(frame => frame.findLast(s => s.kind === "ellipse")?.x ?? NaN);
    return xs.length === 400 && xs.every(x => x > -15 && x < 415) && Math.min(...xs) < 100 && Math.max(...xs) > 300;
  }, "again({}, 400)"],
] satisfies Goal[];
