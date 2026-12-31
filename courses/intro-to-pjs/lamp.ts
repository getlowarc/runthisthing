import { type Goal } from "../../src/goals.ts";

export default [
  ["Make it only work when you click the switch", ({ got }) => {
    const looks = (got as unknown[]).slice(-7).map(frame => JSON.stringify(frame));
    return looks.length === 7 && looks[0] !== looks[6] && looks.every((look, i) => look === looks[i < 5 ? 0 : 6]);
    // on it, above, below, left, right, on it, and in the corner
  }, `drawing(() => again({}, 7, "[mouseX, mouseY] = [[325, 210], [325, 60], [325, 350], [100, 210], [390, 210], [325, 210], [0, 0]][i]; (mouseClicked || mousePressed || mouseReleased)()"))`],
] satisfies Goal[];
