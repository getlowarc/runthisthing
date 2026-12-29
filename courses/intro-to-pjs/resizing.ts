import { isOn, optional, pairsOf, type Goal, type Ran } from "../../src/goals.ts";

const eyesOf = ({ shapes }: Ran) => pairsOf(shapes.filter(s => s.kind !== "line"));

/** Whether each part of the face is twice as big, and twice as far from the middle, when size is */
const resizes = ({ shapes, drew, got }: Ran) => {
  const [x, y, size] = got as [number, number, number], off = 2 + size * .02;
  const face = shapes.filter(s => s.w < 380 && Math.hypot(s.x - x, s.y - y) <= size * .75); // the sky and the sun don't have to
  return face.length >= 4 && face.every(s => drew.some(d => d.kind === s.kind && [d.w - s.w * 2, d.h - s.h * 2, d.x - x - (s.x - x) * 2, d.y - y - (s.y - y) * 2].every(n => Math.abs(n) <= off)));
};

export default [
  ["Draw the other eye", ran => eyesOf(ran).length > 0],
  ["Draw a mouth", ran => eyesOf(ran).some(([a, b]) => ran.shapes.some(s => s.y > Math.max(a.y, b.y) + 5 && s.x > a.x - 10 && s.x < b.x + 10 && !(isOn(a, s) && isOn(b, s))))],
  ["Add something else, like ears or a hat", ({ shapes }) => shapes.length >= 5],
  ["Use size for every part, so it all grows and shrinks together", resizes, "again({ size: size * 2 }), [x, y, size]"],
  optional("Make a variable called eyeSize, and use it for both eyes", ({ drew }) => drew.filter(s => Math.abs(s.w - 7) < .1).length >= 2, "again({ eyeSize: 7 })"),
  optional("Write the face's name under it", ({ calls, got }) => calls.some(c => c[0] === "text" && String(c[1]).trim() && Number(c[3]) > Number(got)), "y"),
] satisfies Goal[];
