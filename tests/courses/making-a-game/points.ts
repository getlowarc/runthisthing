import { like, moves, says, type Goal } from "../../../src/goals.ts";

export default [
  ["Make a variable called score, and start it at 0", ({ got }) => like(got, 0), "score"],
  ["Make double give back twice as much", ({ got }) => like(got, [8, 0, -6]), "[double(4), double(0), double(-3)]"],
  ["Print Game Over", ran => says(ran, "Game Over")],
  ["Make drawCoin draw a circle where you tell it", ({ drew }) => drew.some(s => s.kind === "ellipse" && like(s.x, 70) && like(s.y, 90)), "drawCoin(70, 90)"],
  ["Make something move", moves],
  ["Add 1 to the score when you click", ({ got }) => like(got, 1), "var was = score; mouseClicked(); var now = score - was; score = was; now"],
] satisfies Goal[];
