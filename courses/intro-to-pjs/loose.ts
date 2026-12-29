import { type Goal, type Ran } from "../../src/goals.ts";

const mouse = [100, 300, 200], move = `again({}, 3, "mouseX = [${mouse}][i]; mouseY = [40, 160, 390][i]")`;
const baskets = ({ drewFrames }: Ran) => drewFrames.map(frame => frame.findLast(s => s.w < 250)!);

export default [
  ["Keep the basket on the grass", ran => baskets(ran).length === 3 && baskets(ran).every(b => b.y >= 290 && b.y <= 400 && Math.abs(b.y - baskets(ran)[0]!.y) < 1), move],
  ["Put the mouse in the middle of the basket", ran => baskets(ran).length === 3 && baskets(ran).every((b, i) => Math.abs(b.x - mouse[i]!) <= 8), move],
] satisfies Goal[];
