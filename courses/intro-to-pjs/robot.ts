import { type Goal } from "../../src/goals.ts";

export default [
  ["Keep the robot in the picture", ({ drewFrames }) => {
    const parts = drewFrames.map(frame => frame.filter(s => s.w < 250)), all = parts.flat(), middles = parts.map(p => p[0]?.x ?? NaN);
    return parts.length === 300 && all.every(s => s.x - s.w / 2 >= -8 && s.x + s.w / 2 <= 408) && Math.min(...middles) < 120 && Math.max(...middles) > 280;
  }, `again({}, 300, "keyIsPressed = true; keyCode = i < 150 ? LEFT : RIGHT")`],
] satisfies Goal[];
