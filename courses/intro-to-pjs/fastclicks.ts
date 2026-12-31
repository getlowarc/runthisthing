import { type Call, type Goal, type Ran } from "../../src/goals.ts";

// starts it, gets a point, and starts it again long after it's over. These are the frames right after each start
const replay = `drawing(() => again({}, 1001, "if ([1, 5, 1000].includes(i)) (mouseClicked || mousePressed || mouseReleased)()")).slice(-1000).filter((_, i) => i === 0 || i === 999)`;
const numbers = ({ got }: Ran) => (got as Call[][]).map(frame => frame.filter(c => c[0] === "text").flatMap(c => String(c[1]).match(/\d+/g) ?? []).map(Number)) as [number[], number[]];

export default [
  ["Put the score back at 0 when they play again", ran => { const [first, second] = numbers(ran); return second[first.indexOf(0)] === 0; }, replay],
  ["Put the time back to how it started, too", ran => { const [first, second] = numbers(ran), time = Math.max(...first); return time > 0 && second[first.indexOf(time)] === time; }, replay],
] satisfies Goal[];
