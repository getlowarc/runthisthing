/** good is green, slow is yellow, bad is red and none is gray. says shows under the row when you point at a bar or pick it */
export type Bar = { kind: "good" | "slow" | "bad" | "none"; says: string };

/** A row of bars, like the weeks on the uptime page. It works without a script, and the last bar starts out picked */
export const bars = (name: string, count: string, row: Bar[]) => `<div class="bars" role="radiogroup" aria-label="${name}">
  <h2>${name}</h2><span>${count}</span>
  <div>${row.map(({ kind, says }, i) => `<label class="bar-${kind}"><input type="radio" class="unseen" name="${name}"${i === row.length - 1 ? " checked" : ""}><span>${says}</span></label>`).join("")}</div>
</div>`;

/** What the colors mean */
export const barKey = (words: [Bar["kind"], string][]) => `<p class="bar-key quiet">${words.map(([kind, word]) => `<span class="bar-${kind}">${word}</span>`).join("")}</p>`;
