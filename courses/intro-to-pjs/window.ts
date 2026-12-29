import { type Goal } from "../../src/goals.ts";

export default [
  ["Put the ball in the middle of the box", ({ shapes }) => shapes.some(ball => ball.kind === "ellipse" && shapes.some(box => box.kind === "rect" && Math.hypot(ball.x - box.x, ball.y - box.y) <= 8))],
] satisfies Goal[];
