import { says, type Goal } from "../../../src/goals.ts";

export default [
  ["Print hello world", ran => says(ran, "hello world")],
  ["Print the numbers from 1 to 3", ran => [1, 2, 3].every(n => says(ran, n))],
  ["Use a loop", ({ code }) => /\b(for|while|repeat)\b/.test(code)],
] satisfies Goal[];
