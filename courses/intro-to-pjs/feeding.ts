import { optional, type Call, type Goal, type Ran } from "../../src/goals.ts";

const foods = `find("number", "food")`;
// clicks everywhere, since it might be a button
const click = `${foods}.map(food => again({}, 100, food + " = 1; mouseX = 20 + i % 10 * 40; mouseY = 20 + floor(i / 10) * 40; (mouseClicked || mousePressed || mouseReleased)(); " + food + " > 1"))`;
/** How many of the clicks fed it */
const fed = ({ got }: Ran) => (got as boolean[][]).map(clicks => clicks.filter(Boolean).length);
const everyFrame = ({ got }: Ran) => (got as number[][]).filter(all => all.length > 1);
/** Everything but the number for how much food there is */
const look = (frames: Call[][]) => JSON.stringify(frames.flat().filter(c => c[0] !== "text" || !/\d/.test(String(c[1]))));

export default [
  ["Write how much food is left on the screen", ({ drewWords }) => drewWords.some(w => (w.match(/\d+(\.\d+)?/g) ?? []).some(n => +n >= 2 && +n <= 3)), `for (const food of ${foods}) again({ [food]: 3 })`],
  ["Make it get more food when you click", ran => fed(ran).some(n => n > 0), click],
  ["Make the food go down a little every frame", ran => everyFrame(ran).some(all => all.at(-1)! < all[0]!), `${foods}.map(food => again({}, 200, food))`],
  ["Make your pet look different when there's less than 3 food left", ({ got }) => (got as Call[][][][]).some(([hungry, full]) => look(hungry!) !== look(full!)),
    `${foods}.filter((food, i, all) => all.length === 1 || (left => left.at(-1) < left[0])(again({}, 30, food))).map(food => [1, 5].map(n => drawing(() => again({ [food]: n }))))`],
  optional("Only feed it when you click on your pet, or on a button", ran => fed(ran).some(n => n > 0 && n < 70), click),
  optional("Never let the food go under 0", ran => everyFrame(ran).some(all => Math.min(...all) < .2 && all.every(n => n >= -.001)), `${foods}.map(food => again({ [food]: 0.2 }, 400, food))`),
] satisfies Goal[];
