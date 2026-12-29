import { like, type Goal } from "../../src/goals.ts";

export default [
  ["Get one point for each star", ({ got }) => { const scores = got as number[]; return like(scores[5], 0) && [1, 2].includes(scores.at(-1)!); }, // the new one could land in the same place
    `again({}, 30, "if (i < 6) [mouseX, mouseY] = i === 5 ? [starX, starY] : [-900, -900]; score")`],
  ["Move the star after you get it", ({ got }) => { const spots = got as number[][]; return Math.hypot(spots[8]![0]! - spots[5]![0]!, spots[8]![1]! - spots[5]![1]!) > 1; }, `again({}, 9, "[mouseX, mouseY] = i === 5 ? [starX, starY] : [-900, -900]; [starX, starY]")`],
] satisfies Goal[];
