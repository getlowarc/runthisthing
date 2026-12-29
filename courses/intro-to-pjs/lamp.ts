import { type Goal } from "../../src/goals.ts";

export default [
  // on it, above, below, left, right, on it
  ["Make it only work when you click the switch", ({ got }) => JSON.stringify(got) === "[false,true,true,true,true,true,false]",
    `again({}, 7, "const was = isOn; [mouseX, mouseY] = [[325, 210], [325, 60], [325, 350], [100, 210], [390, 210], [325, 210], [0, 0]][i]; (mouseClicked || mousePressed || mouseReleased)(); was")`],
] satisfies Goal[];
