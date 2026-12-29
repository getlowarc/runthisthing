import { isOn, pairsOf, type Goal } from "../../src/goals.ts";

export default [
  ["Make the eyes move with the head", ({ drew }) => {
    const head = drew.find(s => s.w > 120 && s.w < 380);
    return !!head && pairsOf(drew.filter(s => s.kind === "ellipse" && s.w < 100)).some(([a, b]) => isOn(a, head) && isOn(b, head) && Math.abs((a.x + b.x) / 2 - head.x) <= 20);
  }, "again({ x: 100 })"],
] satisfies Goal[];
