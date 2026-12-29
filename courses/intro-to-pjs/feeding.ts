import { optional, type Goal, type Ran } from "../../src/goals.ts";

// clicks everywhere, since it might be a button
const click = `again({}, 100, "mouseX = 20 + i % 10 * 40; mouseY = 20 + floor(i / 10) * 40; food = 1; (mouseClicked || mousePressed || mouseReleased)(); food > 1")`;
const fed = ({ got }: Ran) => (got as boolean[]).filter(Boolean).length;
const foods = ({ got }: Ran) => got as number[];

export default [
  ["Write how much food is left on the screen", ({ drewWords }) => drewWords.some(w => (w.match(/\d+(\.\d+)?/g) ?? []).some(n => +n >= 2 && +n <= 3)), "again({ food: 3 })"],
  ["Make food go up when you click", ran => fed(ran) > 0, click],
  ["Make food go down a little every frame", ran => foods(ran).at(-1)! < foods(ran)[0]!, `again({}, 200, "food")`],
  ["Make your pet look different when food is under 3", ({ drewFrames: [hungry, full], drewWords }) => JSON.stringify(hungry) !== JSON.stringify(full) || drewWords.some(w => !/\d/.test(w) && drewWords.filter(other => other === w).length % 2), "again({ food: 1 }); again({ food: 5 })"],
  optional("Only feed it when you click on your pet, or on a button", ran => fed(ran) > 0 && fed(ran) < 70, click),
  optional("Never let food go under 0", ran => Math.min(...foods(ran)) < .2 && foods(ran).every(n => n >= -.001), `again({ food: 0.2 }, 400, "food")`),
] satisfies Goal[];
