import { like, type Goal } from "../../src/goals.ts";

export default [
  ["Make middle give back an answer", ({ got }) => (got as unknown[]).every(n => typeof n === "number"), "[middle(10, 20), middle(4, 8)]"],
  ["Make it the right answer", ({ got }) => like(got, [15, 6, 0, 50]), "[middle(10, 20), middle(4, 8), middle(-5, 5), middle(100, 0)]"],
] satisfies Goal[];
