import { isOn, pairsOf, type Goal, type Shape } from "../../src/goals.ts";

const headOf = (shapes: Shape[]) => shapes.find(s => s.w > 120 && s.w < 380);

export default [
  ["Make the eyes move with the head", ({ shapes, drewFrames }) => drewFrames.some(frame => {
    const head = headOf(frame);
    return !!head && Math.abs(head.x - (headOf(shapes)?.x ?? head.x)) > 20
      && pairsOf(frame.filter(s => s.kind === "ellipse" && s.w < 100)).some(([a, b]) => isOn(a, head) && isOn(b, head) && Math.abs((a.x + b.x) / 2 - head.x) <= 20);
  }), `for (const name of find("number", "x")) again({ [name]: 100 })`],
] satisfies Goal[];
