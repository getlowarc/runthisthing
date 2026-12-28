// The uptime site's checks, what it saves and its page. status.ts runs it, on its own Worker so it's still there when the main site isn't
import { type Bar, barKey, bars } from "../client/bars.ts";

export type State = "up" | "slow" | "down";
/** A stretch of time that wasn't up. No end means it's still going, and gap means nothing was checking */
type Time = { part: string; kind: "slow" | "down" | "gap"; from: number; to?: number };
/** Everything it saves. Whatever isn't in times was up. told is what the last email said about each part */
export type Saved = { began: number; checked: number; times: Time[]; told?: Record<string, State> };

const minute = 60000, day = 1440 * minute, week = 7 * day;
const late = 15 * minute; // it checks every 5, so past this it missed some

/** Each part, what it opens, and words that have to be in the answer */
export const parts: Record<string, [url: string, words?: string][]> = {
  "Website": [["https://runthisthing.com/", "RunThisThing"]],
  "Accounts and Saving": [["https://runthisthing.com/api/health", '"ok":true']],
  "Program Files": [["https://runthisthing.com/api/health/files", '"ok":true']],
  "Running Programs": [["https://x.runthisthing.dev/spy.js", "earlyPage"]],
  "Languages": [
    ["https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.js"],
    ["https://cdn.jsdelivr.net/npm/browsercc@0.1.1/dist/index.js"],
    ["https://cdn.jsdelivr.net/npm/wasmoon@1.16.0/dist/index.js"],
    ["https://cdn.jsdelivr.net/npm/@ruby/wasm-wasi@2.10.1/dist/browser.umd.js"],
    ["https://cdn.jsdelivr.net/npm/blockly@13.5.1/blockly.min.js"],
    ["https://cdn.jsdelivr.net/npm/@sqlite.org/sqlite-wasm@3.55.0-build1/dist/index.mjs"],
    ["https://esm.sh/sucrase@3.35.1/es2022/sucrase.bundle.mjs"],
  ],
};

/** Slow is over 3 seconds, or it needed a second try. Down is failing twice in a row */
async function open(url: string, words = "", wait = 2000): Promise<State> {
  const time = async () => {
    const start = Date.now();
    try {
      const r = await fetch(url, { method: words ? "GET" : "HEAD", cache: "no-store", signal: AbortSignal.timeout(10000) });
      return r.ok && (!words || (await r.text()).includes(words)) ? Date.now() - start : Infinity;
    } catch { return Infinity; }
  };
  const first = await time();
  if (first < Infinity) return first > 3000 ? "slow" : "up";
  await new Promise(then => setTimeout(then, wait));
  return await time() < Infinity ? "slow" : "down";
}

/** A part is only down when everything in it is, so one missing language is slow */
export const checkAll = async (wait?: number) => Object.fromEntries(await Promise.all(Object.entries(parts).map(async ([part, urls]) => {
  const all = await Promise.all(urls.map(([url, words]) => open(url, words, wait)));
  return [part, all.every(s => s === "down") ? "down" : all.every(s => s === "up") ? "up" : "slow"] as [string, State];
})));

/** Adds one check to what's saved, and drops anything from before last year */
export function add(saved: Saved | null, found: Record<string, State>, now: number): Saved {
  const { began, checked, times } = saved ? structuredClone(saved) : { began: now, checked: now, times: [] as Time[] };
  if (now - checked > late) {
    for (const t of times) t.to ??= checked;
    times.push({ part: "", kind: "gap", from: checked, to: now });
  }
  for (const [part, state] of Object.entries(found)) {
    const on = times.find(t => t.part === part && !t.to);
    if (on?.kind === state) continue;
    if (on) on.to = now;
    if (state !== "up") times.push({ part, kind: state, from: now });
  }
  const keep = Date.UTC(new Date(now).getUTCFullYear() - 1, 0);
  return { began, checked: now, times: times.filter(t => (t.to ?? now) >= keep) };
}

/** What to email about. It has to be the same two checks in a row, so a blip doesn't send anything */
export function changes(saved: Saved | null, found: Record<string, State>) {
  const told = { ...saved?.told }, news: { part: string; from: State; to: State }[] = [];
  for (const [part, to] of Object.entries(found)) {
    const from = told[part] ?? "up", last = saved?.times.find(t => t.part === part && !t.to)?.kind ?? "up";
    if (to === from || to !== last) continue;
    news.push({ part, from, to });
    told[part] = to;
  }
  return { told, news };
}

const long = (ms: number) => {
  const m = Math.max(1, Math.round(ms / minute)), h = Math.floor(m / 60);
  return [h && `${h} hour${h === 1 ? "" : "s"}`, m % 60 && `${m % 60} minute${m % 60 === 1 ? "" : "s"}`].filter(Boolean).join(" ");
};
const date = (at: number) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** The last 52 weeks of one part. Weeks start on Sunday, in UTC */
export function year(part: string, saved: Saved | null, now: number): { count: string; row: Bar[] } {
  const today = Math.floor(now / day) * day, sunday = today - new Date(today).getUTCDay() * day;
  const { began, checked, times } = saved ?? { began: now, checked: now, times: [] };
  const gone = now - checked > late; // the checks stopped, so nobody knows since then
  const all = [...times, ...gone ? [{ part: "", kind: "gap", from: checked, to: now } as Time] : []].filter(t => t.part === part || t.kind === "gap");
  let known = 0, down = 0;
  const row = Array.from({ length: 52 }, (_, i): Bar => {
    const from = sunday - (51 - i) * week, to = Math.min(from + week, now), start = Math.max(from, began);
    const sum = (kind: Time["kind"]) => all.reduce((n, t) => t.kind === kind ? n + Math.max(0, Math.min(t.to ?? (gone ? checked : now), to) - Math.max(t.from, start)) : n, 0);
    const bad = sum("down"), slow = sum("slow"), gap = sum("gap"), here = Math.max(0, to - start - gap);
    known += here;
    down += bad;
    const says = [bad && `Down for ${long(bad)}`, slow && `${bad ? "degraded" : "Degraded"} for ${long(slow)}`, gap && here && `${bad || slow ? "no" : "No"} data for ${long(gap)}`].filter(Boolean).join(", ");
    return { kind: bad ? "bad" : slow ? "slow" : here ? "good" : "none", says: `${i === 51 ? "This week" : `${date(from)} to ${date(from + 6 * day)}`}: ${says || (here ? "Up" : "No data")}` };
  });
  // rounded down, so it only says 100% when it was
  return { count: known ? `${(Math.floor((1 - down / known) * 10000) / 100).toFixed(2).replace("100.00", "100")}%` : "No Data", row };
}

export const page = (saved: Saved | null, now: number, bellOff = "") => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Uptime - RunThisThing</title>
  <link rel="icon" href="/icon.svg">
  <link rel="stylesheet" href="/status.css">
  <script type="module" src="/status.js"></script>
</head>
<body>
  <header class="header"><div><a class="logo" href="https://runthisthing.com/" aria-label="RunThisThing"><svg viewBox="14 4 770 186" aria-hidden="true"><use href="/logo.svg#logo"/></svg><svg class="rtt" viewBox="0 0 400 186" aria-hidden="true"><use href="/logo.svg#rtt"/></svg></a></div><div></div></header>
  <main class="program uptime">
    <div class="page-top"><h1>Uptime</h1><form>
      <input type="email" name="email" placeholder="Email" aria-label="Email" autocomplete="email" maxlength="254" required>
      <button class="btn btn-main can-load"><span>Subscribe</span></button>
      <button type="button" class="btn btn-second can-load" aria-label="Unsubscribe" title="Unsubscribe"><span>${bellOff}<span class="word">Unsubscribe</span></span></button>
    </form></div>
    ${Object.keys(parts).map(part => { const { count, row } = year(part, saved, now); return bars(part, count, row); }).join("\n    ")}
    ${barKey([["good", "Up"], ["slow", "Degraded"], ["bad", "Down"], ["none", "No Data"]])}
  </main>
</body>
</html>`;
