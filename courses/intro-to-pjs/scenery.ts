import { moves, optional, type Goal, type Ran } from "../../src/goals.ts";

/** Each shape's x, y, w and color in every frame. They're drawn in the same order each time */
const each = ({ drewFrames }: Ran) => (drewFrames[0] ?? []).map((_, i) => drewFrames.map(frame => frame[i]!)).filter(all => all.every(Boolean));
const still = `again({}, 12, "mouseX = 200; mouseY = 200")`, back = `again({}, 5, "mouseX = mouseY = i % 2 ? 350 : 50")`;
/** Goes back and forth along with the mouse. toward is 1, or -1 for the opposite way */
const follows = (ran: Ran, ways: ("x" | "y")[], toward: number[]) => each(ran).some(all => ways.some(way => toward.some(sign => [0, 1, 2, 3].every(i => (all[i + 1]![way] - all[i]![way]) * sign * (i % 2 ? -1 : 1) > 3))));

export default [
  ["Make something move by itself", ran => moves({ ...ran, frames: ran.drewFrames }), still],
  ["Make something else move at a different speed", ran => new Set(each(ran).map(([, , , , , a, b]) => `${(b!.x - a!.x).toFixed(1)},${(b!.y - a!.y).toFixed(1)}`).filter(speed => !/^-?0\.0,-?0\.0$/.test(speed))).size > 1, still],
  ["Make something follow the mouse", ran => follows(ran, ["x", "y"], [1, -1]), back],
  optional("Make something grow, shrink or change color", ran => each(ran).some(all => all[0]!.fill !== all.at(-1)!.fill || Math.abs(all[0]!.w - all.at(-1)!.w) > .1), still),
  optional("Make something go the opposite way of the mouse", ran => follows(ran, ["x", "y"], [-1]), back),
] satisfies Goal[];
