import { optional, pairsOf, isOn, type Goal, type Ran, type Shape } from "../../src/goals.ts";

const eyesOf = (shapes: Shape[]) => pairsOf(shapes.filter(s => s.kind !== "line"));
/** The biggest thing that isn't the sky */
const headOf = (shapes: Shape[]) => shapes.filter(s => s.w < 380).reduce((a, b) => b.w > a.w ? b : a);

/** Whether each part of the face gets twice as big, and twice as far from the middle. The sky and the sun don't have to */
const resizes = ({ shapes, drewFrames }: Ran) => drewFrames.some(frame => {
  const head = headOf(shapes), big = frame.find(s => s.kind === head.kind && Math.abs(s.w - head.w * 2) < 5), off = 2 + head.w * .02;
  const face = shapes.filter(s => s.w < 380 && Math.hypot(s.x - head.x, s.y - head.y) <= head.w * .75);
  return !!big && face.length >= 4 && face.every(s => frame.some(d => d.kind === s.kind && [d.w - s.w * 2, d.h - s.h * 2, d.x - big.x - (s.x - head.x) * 2, d.y - big.y - (s.y - head.y) * 2].every(n => Math.abs(n) <= off)));
});
/** Whether there's a number that makes both eyes half as big, and leaves the head alone */
const sizesEyes = ({ shapes, drewFrames }: Ran) => {
  const head = headOf(shapes), half = (a: Shape, b: Shape) => a.kind === b.kind && Math.abs(a.w - b.w / 2) < 1;
  return drewFrames.some(frame => frame.some(s => s.kind === head.kind && Math.abs(s.w - head.w) < 1)
    && eyesOf(frame).some(([a, b]) => eyesOf(shapes).some(([c, d]) => half(a, c) && half(b, d))));
};

export default [
  ["Draw the other eye", ({ shapes }) => eyesOf(shapes).length > 0],
  ["Draw a mouth", ({ shapes }) => eyesOf(shapes).some(([a, b]) => shapes.some(s => s.y > Math.max(a.y, b.y) + 5 && s.x > a.x - 10 && s.x < b.x + 10 && !(isOn(a, s) && isOn(b, s))))],
  ["Add something else, like ears or a hat", ({ shapes }) => shapes.length >= 5],
  ["Use size for every part, so it all grows and shrinks together", resizes, `for (const name of find("number", "size")) again({ [name]: mine[name] * 2 })`],
  optional("Use one variable for the size of both eyes", sizesEyes, `for (const name of find("number")) again({ [name]: mine[name] / 2 })`),
  optional("Write the face's name under it", ({ calls, shapes }) => calls.some(c => c[0] === "text" && String(c[1]).trim() && Number(c[3]) > headOf(shapes).y)),
] satisfies Goal[];
