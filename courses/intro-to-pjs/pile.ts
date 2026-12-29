import { type Goal, type Ran } from "../../src/goals.ts";

const near = (a: number, b: number) => Math.abs(a - b) <= 5, two = "drawCoin(90, 110, 40); drawCoin(300, 250, 120)";
const coins = ({ drew }: Ran) => [drew.find(s => s.kind === "ellipse"), drew.slice(drew.length / 2).find(s => s.kind === "ellipse")] as const;

export default [
  ["Draw each coin at its own x and y", ran => { const [a, b] = coins(ran); return !!a && !!b && near(a.x, 90) && near(a.y, 110) && near(b.x, 300) && near(b.y, 250); }, two],
  ["Make each coin as big as its size", ran => { const [a, b] = coins(ran); return !!a && !!b && a.w > 0 && Math.abs(b.w / a.w - 3) < .3; }, two],
] satisfies Goal[];
