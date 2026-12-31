import { moves, type Goal } from "../../src/goals.ts";

// puts the mouse on the star in the sixth frame, wherever it got drawn, and leaves it there
const touch = `again({}, 30, "if (i < 6) [mouseX, mouseY] = i === 5 ? typeof starX === 'number' ? [starX, starY] : $trying.findLast(c => c[0] === 'ellipse').slice(1, 3) : [-900, -900]")`;

export default [
  ["Get one point for each star", ({ drewWords }) => {
    const scores = drewWords.flatMap(w => w.match(/\d+/g) ?? []).map(Number);
    return scores[0] === 0 && [1, 2].includes(scores.at(-1)!); // the new one could land in the same place
  }, touch],
  ["Move the star after you get it", ran => moves({ ...ran, frames: ran.drewFrames }), touch],
] satisfies Goal[];
