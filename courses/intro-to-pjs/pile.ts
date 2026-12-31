import { shapesOf, type Call, type Goal, type Ran } from "../../src/goals.ts";

const near = (a: number, b: number) => Math.abs(a - b) <= 5;
const coins = ({ got }: Ran) => (got as Call[][][]).map(two => two.map(calls => shapesOf(calls).find(s => s.kind === "ellipse")));
const two = `find("function", "drawCoin").map(name => [[90, 110, 40], [300, 250, 120]].map(spot => drawing(() => mine[name](...spot)).flat()))`;

export default [
  ["Draw each coin at its own x and y", ran => coins(ran).some(([a, b]) => !!a && !!b && near(a.x, 90) && near(a.y, 110) && near(b.x, 300) && near(b.y, 250)), two],
  ["Make each coin as big as its size", ran => coins(ran).some(([a, b]) => !!a && !!b && a.w > 0 && Math.abs(b.w / a.w - 3) < .3), two],
] satisfies Goal[];
