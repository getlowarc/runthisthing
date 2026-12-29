import { isOn, optional, pairsOf, type Goal, type Ran, type Shape } from "../../src/goals.ts";

/** Any two that could be eyes, as long as the rest works with them. They might be ears */
const withEyes = ({ shapes }: Ran, works: (eyes: readonly [Shape, Shape]) => boolean = () => true) => pairsOf(shapes.filter(s => s.kind !== "line")).some(works);

export default [
  ["Change the background color", ({ calls, shapes }) => calls.some(c => c[0] === "background" && c.slice(1).join() !== "120,200,255") || shapes.some(s => s.w >= 380 && s.h >= 380)],
  ["Draw two eyes", ran => withEyes(ran)],
  ["Put something smaller on each eye", ran => withEyes(ran, eyes => eyes.every(eye => ran.shapes.slice(ran.shapes.indexOf(eye) + 1).some(s => s.w * s.h < eye.w * eye.h && isOn(s, eye))))],
  ["Draw a mouth", ran => withEyes(ran, ([a, b]) => ran.shapes.some(s => s.y > Math.max(a.y, b.y) + 10 && s.x > a.x - 10 && s.x < b.x + 10 && !(isOn(a, s) && isOn(b, s))))],
  ["Add something with a triangle or a line", ({ shapes }) => shapes.some(s => s.kind === "triangle" || s.kind === "line")],
  optional("Use arc for something", ({ shapes }) => shapes.some(s => s.kind === "arc")),
  optional("Use 12 shapes or more", ({ shapes }) => shapes.length >= 12),
] satisfies Goal[];
