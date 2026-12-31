import { optional, type Goal, type Ran } from "../../src/goals.ts";

// a click could be on a button, so these try the whole picture until it does something
const click = "mouseX = 20 + i % 10 * 40; mouseY = 20 + floor(i / 10) * 40; (mouseClicked || mousePressed || mouseReleased)()";
const scores = `find("number", "score")`;
type Answers = [scene: string, score: number][];
/** Plays it the same way twice with random turned off, once with everything to one side and once to the other */
const both = `const real = random; random = (low = 1, high) => high === undefined ? low / 2 : (low + high) / 2;
  try { for (const [at, keys] of [[60, [LEFT, UP]], [340, [RIGHT, DOWN]]]) again({}, 40, \`if (!i) scene = "play"; mouseX = mouseY = \${at}; keyIsPressed = true; keyCode = \${JSON.stringify(keys)}[i % 2]; if (i % 10 === 5) { if (keyPressed) keyPressed(); if (\${at} > 200) (mouseClicked || mousePressed || mouseReleased || (() => {}))(); }\`); } finally { random = real; }`;

/** What they call the score. It goes up, and it isn't only for counting in a loop */
const scoresIn = ({ code }: Ran) => {
  const loops = [...code.matchAll(/\bfor\s*\(\s*(?:var|let)?\s*(\w+)/g)].map(m => m[1]);
  return [...code.matchAll(/(?<![\w$.])(\w+)\s*(?:\+\+|\+=|=(?!=)[^;]*\b\1\b[^;]*\+|=(?!=)[^;]*\+[^;]*\b\1\b)|\+\+\s*(\w+)/g)].map(([, a, b]) => a ?? b!).filter(name => !loops.includes(name));
};
/** Whether it gets written on the screen */
const written = ({ code }: Ran, name: string) => new RegExp(`\\btext\\s*\\([^;]*\\b${name}\\b`).test(code);

export default [
  ["Make a click on the start screen set scene to \"play\"", ({ got }) => { const all = got as Answers; return all[0]![0] === "start" && all.some(([scene]) => scene === "play"); }, `again({ scene: "start" }, 101, "if (i && scene === 'start') { ${click.replace("i %", "(i - 1) %").replace("i /", "(i - 1) /")} } [scene]")`],
  ["Make a player that moves with the mouse or the arrow keys", ({ drewFrames }) => { const half = drewFrames.length / 2; return JSON.stringify(drewFrames.slice(0, half)) !== JSON.stringify(drewFrames.slice(half)); }, both],
  ["Make the score go up during the game", ran => { const all = scoresIn(ran); return all.some(name => /^score$/i.test(name) || written(ran, name)); }],
  ["Write the score on the screen", ({ drewWords }) => drewWords.some(w => /\b4[78]\b/.test(w)), `for (const name of ${scores}) for (const at of ["play", "over"]) again({}, 1, "scene = '" + at + "'; " + name + " = 47")`],
  ["Set scene to \"over\" when the game ends", ({ code }) => /\bscene\s*=\s*["'`]over["'`]/i.test(code)],
  ["Make a click on the last screen start over, with the score back at 0", ({ got }) => (got as Answers[]).some(all => all.some(([scene, score]) => scene !== "over" && Math.abs(score) < 1)), `${scores}.map(name => again({}, 201, "if (!i) { scene = 'over'; " + name + " = 50; } if (i && !(scene === 'play')) { ${click.replace("i %", "(i - 1) % 100 %").replace("i /", "(i - 1) % 100 /")} } [scene, " + name + "]"))`],
  optional("Remember the highest score", ran => scoresIn(ran).some(score => (ran.got as string[]).some(name => name !== score
    && new RegExp(`(?<![\\w$.])${name}\\s*=(?!=)[^;]*\\b${score}\\b`).test(ran.code) && new RegExp(`\\bmax\\s*\\(|\\b${name}\\s*[<>]|[<>]=?\\s*${name}\\b`).test(ran.code))), `find("number")`),
  optional("Use a list to have more than one of something", ({ code }) => /\.push\s*\(|=\s*\[/.test(code)),
] satisfies Goal[];
