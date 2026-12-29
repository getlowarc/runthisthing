import { like, type Goal } from "../../src/goals.ts";

const replay = `again({ scene: "over", score: 5, time: 0 }, 3, "if (i === 1) mouseClicked(); [scene, score, time]")`;

export default [
  ["Start the score back at 0", ({ got }) => like((got as unknown[][])[2]![1], 0), replay],
  ["Give them all of their time back", ({ got }) => { const [scene, , time] = (got as unknown[][])[2]!; return scene === "play" && Number(time) > 60; }, replay],
] satisfies Goal[];
