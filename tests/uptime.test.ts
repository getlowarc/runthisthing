import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { asHtml, asText, type Email } from "../src/server/email.ts";
import { answer, sendAll, statusEmail } from "../src/server/updates.ts";
import { add, changes, checkAll, page, parts, type Saved, year } from "../src/server/uptime.ts";

const minute = 60000, day = 1440 * minute, up = Object.fromEntries(Object.keys(parts).map(p => [p, "up" as const]));
const run = (saved: Saved | null, from: number, to: number, found: Parameters<typeof add>[1] = up) => { for (let t = from; t < to; t += 5 * minute) saved = add(saved, found, t); return saved; };

test("only saves the bad times", () => {
  const start = Date.UTC(2027, 5, 7);
  let s = run(null, start, start + day);
  assert.deepEqual(s!.times, []);
  s = run(s, start + day, start + day + 30 * minute, { ...up, Website: "down" });
  s = run(s, start + day + 30 * minute, start + day + 40 * minute, { ...up, Website: "slow" });
  s = run(s, start + day + 40 * minute, start + 2 * day);
  assert.deepEqual(s!.times.map(t => [t.part, t.kind, (t.to! - t.from) / minute]), [["Website", "down", 30], ["Website", "slow", 10]]);
  const { count, row } = year("Website", s, start + 2 * day);
  assert.equal(row.length, 52);
  assert.deepEqual(row[51], { kind: "bad", says: "This week: Down for 30 minutes, degraded for 10 minutes" });
  assert.equal(row[50]!.kind, "none");
  assert.equal(count, "98.95%"); // 30 of 2880 minutes, rounded down
  assert.deepEqual([year("Languages", s, start + 2 * day).count, year("Languages", s, start + 2 * day).row[51]!.says], ["100%", "This week: Up"]);
});

test("missed checks are no data, not up or down", () => {
  const start = Date.UTC(2027, 5, 7);
  let s = run(null, start, start + 60 * minute, { ...up, Website: "down" });
  const says = (now: number) => year("Website", s, now).row[51]!.says;
  assert.equal(says(start + 175 * minute), "This week: Down for 55 minutes, no data for 2 hours"); // still not checking
  s = add(s, up, start + 175 * minute);
  assert.equal(says(start + 175 * minute), "This week: Down for 55 minutes, no data for 2 hours");
  assert.equal(year("Website", s, start + 175 * minute).count, "0.00%");
  assert.equal(year("Website", null, start).count, "No Data");
});

test("keeps this year and last year", () => {
  const time = (y: number) => ({ part: "Website", kind: "down" as const, from: Date.UTC(y, 5), to: Date.UTC(y, 5) + minute });
  const s = add({ began: 0, checked: Date.UTC(2029, 0), times: [2026, 2027, 2028].map(time) }, up, Date.UTC(2029, 0));
  assert.deepEqual(s.times, [time(2028)]);
});

test("a week that's split between two bars counts in both", () => {
  const sunday = Date.UTC(2027, 5, 6), s = { began: sunday - 7 * day, checked: sunday + day, times: [{ part: "Website", kind: "down" as const, from: sunday - 10 * minute, to: sunday + 20 * minute }] };
  assert.deepEqual(year("Website", s, sunday + day).row.slice(50).map(b => b.says), ["May 30 to Jun 5: Down for 10 minutes", "This week: Down for 20 minutes"]);
  assert.equal(page(s, sunday + day).match(/type="radio"/g)!.length, 52 * 5);
});

test("tells slow, down and up apart", async t => {
  const tries = new Map<string, number>();
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const n = (tries.get(url) ?? 0) + 1;
    tries.set(url, n);
    if (url.endsWith("/health")) return new Response("broken", { status: 500 });
    if (url.endsWith("/health/files") && n === 1) throw new Error("no answer");
    if (url.includes("esm.sh")) return new Response("", { status: 404 });
    return new Response(url.endsWith(".dev/spy.js") ? "some other page" : 'RunThisThing "ok":true');
  });
  assert.deepEqual(await checkAll(0), { "Website": "up", "Accounts and Saving": "down", "Program Files": "slow", "Running Programs": "down", "Languages": "slow" });
});

test("it checks the same versions programs load", () => {
  const sandbox = readdirSync("sandbox").filter(f => /\.(js|html)$/.test(f)).map(f => readFileSync("sandbox/" + f, "utf8")).join();
  for (const [url] of parts.Languages!) assert.ok(sandbox.includes(url.replace(/[^/]*$/, "")), url);
  assert.ok(readFileSync("sandbox/spy.js", "utf8").includes(parts["Running Programs"]![0]![1]!));
});

/** Enough of Cloudflare's storage for these */
const storage = () => {
  const all = new Map<string, { value: string; metadata?: unknown }>();
  return { all, get: async (k: string) => all.get(k)?.value ?? null, put: async (k: string, value: string, more?: { metadata?: unknown }) => void all.set(k, { value, metadata: more?.metadata }), delete: async (k: string) => void all.delete(k),
    list: async ({ prefix, limit = 1000 }: { prefix: string; limit?: number }) => ({ list_complete: true, keys: [...all].filter(([k]) => k.startsWith(prefix)).slice(0, limit).map(([name, { metadata }]) => ({ name, metadata })) }) } as any;
};
const site = "https://status.example";

test("a change has to last two checks before it's emailed, and only once", () => {
  let s: Saved | null = null, now = Date.UTC(2027, 5, 7);
  const check = (website: "up" | "slow" | "down") => { const found = { ...up, Website: website }, { told, news } = changes(s, found); s = { ...add(s, found, now += 5 * minute), told }; return news.map(n => `${n.part} ${n.from} ${n.to}`).join(); };
  assert.deepEqual((["up", "up", "down", "up", "up", "down", "down", "down", "slow", "down", "up", "up", "up"] as const).map(check), ["", "", "", "", "", "", "Website up down", "", "", "", "", "Website down up", ""]);
});

test("subscribing takes a confirmed email, and every way out works", async () => {
  const kv = storage(), mail: { to: string; email: Email }[] = [], send = async (to: string, email: Email) => void mail.push({ to, email }), ask = (what: object) => answer(kv, what, site, send);
  const everyone = async () => { mail.length = 0; await sendAll(kv, statusEmail([{ part: "Website", from: "up", to: "down" }], { ...up, Website: "down" }, site), site, send); return mail.map(m => m.to); };
  const join = async (email: string) => { mail.length = 0; assert.deepEqual(await ask({ do: "subscribe", email }), {}); return mail[0]?.email.url.split("confirm=")[1]; };

  const id = await join(" Kid@Example.com ");
  assert.deepEqual([mail[0]!.to, await everyone()], ["kid@example.com", []]); // not until it's confirmed
  assert.equal(await join("kid@example.com"), undefined); // already has a link
  assert.deepEqual([await ask({ do: "confirm", id }), await ask({ do: "confirm", id }), await everyone()], [{}, {}, ["kid@example.com"]]);
  assert.equal(mail[0]!.email.subject, "Website Is Down");

  // the button in the email
  assert.deepEqual(await ask({ do: "unsubscribe", id: mail[0]!.email.stop!.split("unsubscribe=")[1] }), {});
  assert.deepEqual(await everyone(), []);
  // the button on the page, which leaves nothing behind once the confirm link runs out
  await ask({ do: "confirm", id: await join("two@example.com") });
  assert.deepEqual([await everyone(), await ask({ do: "unsubscribe", email: "TWO@example.com" }), await everyone()], [["two@example.com"], {}, []]);
  assert.deepEqual([...kv.all.keys()].filter(k => !/^(new|asked):/.test(k)), []);

  for (const wrong of [{}, { do: "subscribe", email: "nope" }, { do: "subscribe", email: "a@b.c, d@e.f" }, { do: "subscribe", email: 5 }, { do: "confirm", id: "to:x" }, { do: "confirm", id: crypto.randomUUID() }]) assert.ok((await ask(wrong)).error, JSON.stringify(wrong));
  for (let i = 0; i < 60; i++) await ask({ do: "subscribe", email: `n${i}@example.com` });
  assert.equal([...kv.all.keys()].filter(k => k.startsWith("asked:")).length, 50);
});

test("one email that fails doesn't stop the rest, and other emails look the same as before", async t => {
  t.mock.method(console, "error", () => {});
  const kv = storage(), got: string[] = [];
  for (const n of ["a", "b", "c"]) await kv.put(`to:${n}@example.com`, n, { metadata: { id: n } });
  const email = statusEmail([{ part: "Website", from: "down", to: "up" }, { part: "Languages", from: "up", to: "slow" }], { ...up, Languages: "slow" }, site);
  await sendAll(kv, email, site, async to => { if (to[0] === "b") throw new Error("full"); got.push(to); });
  assert.deepEqual(got, ["a@example.com", "c@example.com"]);
  assert.match(asText({ ...email, stop: site + "/?unsubscribe=a" }), /Website went from Down to Up\. Languages went from Up to Degraded\.[^]*Languages: Degraded[^]*Unsubscribe: https/);
  assert.ok(asHtml({ ...email, stop: site }, site).includes(">Unsubscribe</a>"));
  assert.ok(!/Unsubscribe|undefined/.test(asHtml({ subject: "Hi", before: "Hi", button: "Go", url: site, after: "" }, site)));
});
