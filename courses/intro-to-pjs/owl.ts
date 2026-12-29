import { type Goal } from "../../src/goals.ts";

export default [
  ["Put the eyes on top of the head", ({ shapes }) => {
    const head = shapes.findLastIndex(s => s.w > 150 && s.w < 380);
    return head >= 0 && shapes.slice(head + 1).filter(s => s.kind === "ellipse" && s.w < 150).length >= 4;
  }],
] satisfies Goal[];
