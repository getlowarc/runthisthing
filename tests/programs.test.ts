import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import express from "express";
import { build } from "../src/client/editor/build.ts";
import { filesError, list, mainOf, move, nameError, remove, sameFiles, setMain } from "../src/client/editor/files.ts";
import { isLook, splitNick } from "../src/effects.ts";
import { edits, merge } from "../src/client/program/merge.ts";
import { nameRule, privateId, privateName } from "../src/address.ts";
import { alertModerators, cleanUp, giveUsernames } from "../src/server/chores.ts";
import { comments } from "../src/server/routes/comments.ts";
import { dev } from "../src/server/routes/dev.ts";
import { intro, pages } from "../src/server/routes/pages.ts";
import { people } from "../src/server/routes/people.ts";
import { posts } from "../src/server/routes/posts.ts";
import { programs } from "../src/server/routes/programs.ts";
import { randomBytes } from "node:crypto";
import { money, prices, saving } from "../src/promos.ts";
import { apply, changes, emptyTrash, readCode, useFiles } from "../src/server/blobs.ts";
import { useRooms } from "../src/server/live.ts";
import { checkRest, scan, usePictures, useScanner } from "../src/server/pictures.ts";
import { progress } from "../src/server/routes/progress.ts";
import { quizzes } from "../src/server/routes/quizzes.ts";
import { reports, suspended } from "../src/server/routes/reports.ts";
import { notifications } from "../src/server/routes/notifications.ts";
import { teams } from "../src/server/routes/teams.ts";
import { help } from "../src/server/routes/help.ts";
import { accounts, notSwitched, sameAccount, switchedTo, switching } from "../src/server/routes/switching.ts";
import { format, namesIn } from "../src/client/comments/format.ts";
import { usernames } from "../src/server/routes/usernames.ts";

const folder = new URL("../migrations/", import.meta.url);

const inR2 = new Map<string, Buffer>();
useFiles({ put: async (k: string, v: Buffer) => { inR2.set(k, Buffer.from(v)); }, get: async (k: string) => inR2.has(k) ? { arrayBuffer: async () => new Uint8Array(inR2.get(k)!).buffer } : null, delete: async (all: string[]) => all.forEach(k => inR2.delete(k)) } as any);

// just enough of D1 to run the real queries
// D1 is stricter than node:sqlite in places, so this checks those too
function fakeD1(db: DatabaseSync) {
  const plain = (row: any) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Uint8Array ? [...v] : v])); // what D1 does with bytes
  // each set of brackets counts on its own
  const unions = (sql: string): number => {
    const inner: string[] = [], flat = sql.replace(/\([^()]*\)/g, m => (inner.push(m.slice(1, -1)), ""));
    return Math.max((flat.match(/\bUNION\b/g) ?? []).length * +!inner.length, ...inner.map(unions), inner.length ? unions(flat) : 0);
  };
  const prepare = (sql: string, values: any[] = []): any => (assert.ok(unions(sql) < 5, "D1 allows 5 parts in a UNION"), {
    bind: (...v: any[]) => prepare(sql, v),
    first: async () => { const row = db.prepare(sql).get(...values); return row ? plain(row) : null; },
    all: async () => ({ results: db.prepare(sql).all(...values).map(plain) }),
    run: async () => prepare(sql, values).now(),
    now: () => ({ meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  return { prepare, batch: async (all: any[]) => {
    assert.ok(all.length, "D1 doesn't allow an empty batch");
    db.exec("BEGIN");
    try { const done = all.map(s => s.now()); db.exec("COMMIT"); return done; }
    catch (e) { db.exec("ROLLBACK"); throw e; }
  } } as any;
}

async function start(wait = 0) {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
  db.exec("INSERT INTO people (id, name) VALUES ('a', 'orbitkid'), ('b', 'mossy'), ('c', 'newperson')");
  // nobody's new here, unless a test says so
  db.exec("UPDATE people SET approved = 1; CREATE TRIGGER not_new AFTER INSERT ON people BEGIN UPDATE people SET approved = 1 WHERE id = new.id; END");
  // moderators and devs need two-step sign-in, so here they get it right away
  const safe = (id: string) => `INSERT OR IGNORE INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (${id}, '', ${id} || '@safe', 1, 0, 0); UPDATE "user" SET twoFactorEnabled = 1 WHERE id = ${id};`;
  for (const table of ["moderators", "devs"]) db.exec(`CREATE TRIGGER safe_${table} AFTER INSERT ON ${table} BEGIN ${safe("new.person")} END`);
  db.exec(`CREATE TRIGGER safe_user AFTER INSERT ON "user" WHEN new.id IN (SELECT person FROM moderators) BEGIN UPDATE "user" SET twoFactorEnabled = 1 WHERE id = new.id; END`);
  const mail: { to: string; token: string }[] = [];
  const setup = { site: "http://x", send: async (to: string, email: { url: string }) => { if (to === "broken@x") throw new Error("no mail"); mail.push({ to, token: email.url.split("=")[1]! }); } };
  const who = async (req: express.Request) => req.get("who") || undefined;
  const server = express().use(express.json({ limit: "11mb" }), suspended(fakeD1(db), who)).use("/posts", posts(fakeD1(db), who), comments(fakeD1(db), who, "post")).use("/lessons", comments(fakeD1(db), who, "lesson", async () => ["making-a-game.setup", "making-a-game.moving"])).use( dev(fakeD1(db), who), people(fakeD1(db), who, setup), usernames(fakeD1(db), who, setup), reports(fakeD1(db), who), notifications(fakeD1(db), who), help(fakeD1(db), who), progress(fakeD1(db), who), quizzes(fakeD1(db), who), teams(fakeD1(db), who), programs(fakeD1(db), who, wait), comments(fakeD1(db), who, "program")).listen(0);
  const call = async (method: string, path: string, who = "", body?: object) => {
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, { method, headers: { who, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json() as any };
  };
  return { call, db, mail, address: () => server.address() as AddressInfo, close: () => server.close() };
}
const files = { "index.html": "<p>hi \"there\" é</p>\n", "js/": "", "js/game.js": "1" };

test("make, open and save a program", async () => {
  const { call, db, close } = await start();
  assert.equal((await call("POST", "/", "", { name: "x", files })).status, 401);
  assert.equal((await call("POST", "/", "nameless", { name: "x", files })).status, 403);
  assert.equal((await call("POST", "/", "a", { name: "  ", files })).status, 400);
  assert.equal((await call("POST", "/", "a", { name: "x", files: { "../x": "" } })).status, 400);
  assert.equal((await call("POST", "/", "a", { name: "x", files: { a: "x".repeat(5_000_001) } })).status, 400);

  const made = (await call("POST", "/", "a", { name: " Space Dodge ", files })).data;
  const open = (who?: string) => call("GET", "/" + made.id, who);
  const { data } = await open("a");
  assert.deepEqual([data.name, data.by, data.canSave, data.files], ["Space Dodge", "orbitkid", true, files]);
  assert.equal((await open()).data.canSave, false);
  assert.equal((await call("GET", "/nope")).status, 404);

  const save = (who: string, base: unknown, files: object) => call("PUT", `/${made.id}/files`, who, { base, files });
  assert.equal((await save("b", made.updated, {})).status, 403);
  const saved = await save("a", made.updated, { "index.html": "new" });
  assert.equal(saved.status, 200);
  assert.deepEqual((await open()).data.files, { "index.html": "new" });

  // an old copy can't wipe out the new one until you say so
  const old = await save("a", made.updated, { "index.html": "old" });
  assert.deepEqual([old.status, old.data.updated], [409, saved.data.updated]);
  assert.deepEqual((await open()).data.files, { "index.html": "new" });
  assert.equal((await save("a", old.data.updated, { "index.html": "old" })).status, 200);

  const both = (await open()).data.updated;
  const two = await Promise.all([save("a", both, { a: "1" }), save("a", both, { a: "2" })]);
  assert.deepEqual(two.map(r => r.status).sort(), [200, 409]);
  assert.equal((await open()).data.files.a, two[0]!.status === 200 ? "1" : "2");
  assert.ok(Number(db.prepare("SELECT updated FROM developers").get()!.updated) > made.updated);
  close();
});

test("fork, rename and delete", async () => {
  const { call, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "Space Dodge", files })).data;
  assert.equal((await call("POST", `/${id}/fork`, "", {})).status, 401);
  assert.equal((await call("POST", "/nope/fork", "b", {})).status, 404);

  const copy = (await call("POST", `/${id}/fork`, "b", {})).data.id;
  const opened = (await call("GET", "/" + copy, "b")).data;
  assert.deepEqual([opened.name, opened.by, opened.fromId, opened.fromBy, opened.canSave, opened.isOwner, opened.files], ["Fork of \"Space Dodge\"", "mossy", id, "orbitkid", true, true, files]);
  const again = (await call("POST", `/${copy}/fork`, "a", {})).data.id;
  assert.equal((await call("GET", "/" + again)).data.name, "Fork of \"Space Dodge\"");
  const long = (await call("POST", "/", "a", { name: "é".repeat(100), files })).data.id, longFork = (await call("POST", `/${long}/fork`, "b", {})).data.id;
  assert.equal((await call("GET", "/" + longFork)).data.name.length, 100);
  assert.equal("owner" in opened, false);
  const changed = (await call("POST", `/${id}/fork`, "b", { files: { "index.html": "mine" } })).data.id;
  assert.deepEqual((await call("GET", "/" + changed)).data.files, { "index.html": "mine" });
  assert.equal((await call("POST", `/${id}/fork`, "b", { files: { "..": "" } })).status, 400);
  assert.deepEqual((await call("GET", "/" + id)).data.files, files);
  assert.equal((await call("GET", "/" + id)).data.forks, 2);
  assert.equal((await call("GET", `/${id}/forks`)).data.length, 2);

  for (const who of ["", "b"]) {
    assert.equal((await call("PATCH", "/" + id, who, { name: "x" })).status, 403);
    assert.equal((await call("DELETE", "/" + id, who)).status, 403);
  }
  assert.equal((await call("PATCH", "/" + id, "a", { name: " " })).status, 400);
  assert.equal((await call("PATCH", "/" + id, "a", { name: "New name" })).status, 200);
  assert.equal((await call("GET", "/" + copy)).data.fromName, "New name");
  assert.equal((await call("DELETE", "/" + id, "a")).status, 200);
  assert.equal((await call("GET", "/" + id)).status, 404);
  const left = (await call("GET", "/" + copy)).data;
  assert.deepEqual([left.isFork, left.fromId, left.files], [1, null, files]);
  close();
});

test("program settings", async () => {
  const { call, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "Space Dodge", files })).data, get = async (id: string) => (await call("GET", "/" + id)).data;
  const usual = { indent: "", wrap: true, brackets: true, hints: true, rerun: true, console: false }, before = await get(id);
  assert.deepEqual(before.settings, usual);
  for (const who of ["", "b"]) assert.equal((await call("PUT", `/${id}/settings`, who, { wrap: true })).status, 403);
  assert.deepEqual((await call("PUT", `/${id}/settings`, "a", { indent: "tab", wrap: false, hints: "no", more: 1 })).data, { ...usual, indent: "tab", wrap: false });
  const after = await get(id);
  assert.deepEqual([after.settings.indent, after.updated], ["tab", before.updated]); // not a save, or unsaved code would clash with it
  assert.deepEqual((await get((await call("POST", `/${id}/fork`, "b", {})).data.id)).settings, after.settings);
  assert.deepEqual((await call("PUT", `/${id}/settings`, "a", { indent: "9999" })).data, usual);
  close();
});

test("suggest changes and accept them", async () => {
  const { call, close } = await start();
  const { id, updated } = (await call("POST", "/", "a", { name: "Space Dodge", files: { a: "1\n2\n3", b: "b" } })).data;
  const { id: fork, updated: forked } = (await call("POST", `/${id}/fork`, "b", {})).data;
  const suggest = (note: string, who = "b") => call("POST", `/${fork}/suggest`, who, { note });
  assert.equal((await suggest("hi")).status, 400);
  const saved = (await call("PUT", `/${fork}/files`, "b", { base: forked, files: { a: "1\n2\nthree", b: "b" } })).data.updated;
  assert.equal((await suggest("hi", "a")).status, 403);
  assert.equal((await suggest(" ")).status, 400);
  const { id: n } = (await suggest("hi")).data;
  assert.equal((await suggest("Better 3")).data.id, n);

  // the original moves on, and nobody loses anything
  const newer = (await call("PUT", `/${id}/files`, "a", { base: updated, files: { a: "one\n2\n3", b: "b", c: "c" } })).data.updated;
  const map = (files: object) => new Map<string, string>(Object.entries(files));
  const look = async () => (await call("GET", `/${id}/suggestions/${n}`, "b")).data;
  const s = await look();
  assert.deepEqual([s.note, s.by, s.isMine, "person" in s], ["Better 3", "mossy", true, false]);
  const merged = merge(map(s.base), map({ a: "one\n2\n3", b: "b", c: "c" }), map(s.files), "now");
  assert.deepEqual([Object.fromEntries(merged.files), merged.clashes], [{ a: "one\n2\nthree", b: "b", c: "c" }, []]);

  const accept = (who: string, seen = s.updated, base = newer) => call("PUT", `/${id}/files`, who, { base, seen, suggestion: n, files: Object.fromEntries(merged.files) });
  assert.equal((await accept("b")).status, 403);
  assert.equal((await accept("a", s.updated - 1)).status, 409);
  assert.equal((await accept("a", s.updated, updated)).status, 409);
  assert.equal((await look()).closed, null);
  assert.equal((await call("GET", "/" + id)).data.suggestions, 1);
  assert.equal((await accept("a")).status, 200);
  assert.deepEqual([(await look()).accepted, (await call("GET", "/" + id)).data.files.a], [1, "one\n2\nthree"]);
  assert.equal((await accept("a")).status, 409);
  assert.equal((await suggest("again")).status, 400);

  // saying no, then taking one back by deleting the fork
  await call("PUT", `/${fork}/files`, "b", { base: saved, files: { a: "x" } });
  const two = (await suggest("again")).data.id;
  assert.equal((await call("POST", `/${id}/suggestions/${two}/close`, "", {})).status, 403);
  assert.equal((await call("POST", `/${id}/suggestions/${two}/close`, "a", {})).status, 200);
  assert.equal((await suggest("please")).status, 201);
  // the owner blocked them, so they can't send one or change the one they sent
  await call("PUT", "/people/mossy/block", "a", {});
  assert.equal((await suggest("sneaky")).data.error, "You can't send suggestions here.");
  assert.equal((await call("GET", `/${id}/suggestions`)).data[0].note, "please");
  await call("DELETE", "/people/mossy/block", "a");
  assert.equal((await suggest("thanks")).status, 201);
  assert.equal((await call("DELETE", "/" + fork, "b")).status, 200);
  assert.deepEqual((await call("GET", `/${id}/suggestions`)).data.map((s: any) => [s.note, s.accepted]), [["again", 0], ["Better 3", 1]]);
  close();
});

test("a program has 50 developers at most, counting invites", async () => {
  const { call, db, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "Full", files })).data, names = Array.from({ length: 50 }, (_, i) => "extra" + i);
  for (const n of names) db.prepare("INSERT INTO people (id, name) VALUES (?1, ?1)").run(n);
  const invite = async (names: string[]) => (await call("POST", `/${id}/developers`, "a", { names })).status;
  assert.deepEqual([await invite([...names, "mossy"]), await invite(names), await invite(names.slice(1)), await invite(["extra0"]), await invite(names.slice(1, 3))], [400, 400, 201, 400, 201]);
  close();
});

test("invite, join, remove and leave", async () => {
  const { call, close } = await start();
  const { id, updated } = (await call("POST", "/", "a", { name: "Space Dodge", files })).data;
  const invite = (name: unknown, who = "a") => call("POST", `/${id}/developers`, who, { names: [name] });
  const list = async (who = "a") => { const { people, invited } = (await call("GET", `/${id}/developers`, who)).data; return [people.map((p: any) => p.name), invited.map((p: any) => p.name)]; };
  const save = (who: string, base: number) => call("PUT", `/${id}/files`, who, { base, files: { ...files, new: who + base } });

  assert.equal((await invite("mossy", "b")).status, 403);
  assert.equal((await invite("nobody")).status, 404);
  assert.equal((await invite({})).status, 400);
  assert.equal((await call("POST", `/${id}/developers`, "a", { names: [] })).status, 400);
  assert.equal((await call("POST", `/${id}/developers`, "a", { names: ["mossy", "nobody"] })).status, 404); // all of them or none
  assert.equal((await invite("orbitkid")).status, 409);
  assert.deepEqual(await list(), [["orbitkid"], []]);
  assert.equal((await call("POST", `/${id}/developers`, "a", { names: ["mossy", "newperson"] })).status, 201);
  assert.equal((await list())[1]!.length, 2);
  for (const n of ["mossy", "newperson"]) await call("DELETE", `/${id}/developers/${n}`, "a");
  assert.equal((await invite("MOSSY")).status, 201);
  assert.equal((await invite("mossy")).status, 201);
  assert.deepEqual([await list(), await list("b")], [[["orbitkid"], ["mossy"]], [["orbitkid"], []]]);

  // nobody's a developer until they say yes
  assert.equal((await save("b", updated)).status, 403);
  assert.equal((await call("POST", `/${id}/join`, "c", {})).status, 403);
  const [asked] = (await call("GET", "/invites", "b")).data;
  assert.deepEqual([asked.id, asked.name, asked.by], [id, "Space Dodge", "orbitkid"]);
  assert.deepEqual([(await call("GET", `/${id}/developers`, "b")).data.invitedYou, (await call("GET", `/${id}/developers`, "c")).data.invitedYou], [true, false]);
  assert.deepEqual((await call("GET", "/invites")).data, []);
  assert.equal((await call("POST", `/${id}/join`, "b", {})).status, 200);
  assert.deepEqual((await call("GET", "/invites", "b")).data, []);
  const saved = await save("b", updated);
  assert.equal(saved.status, 200);
  assert.deepEqual(await list(), [["mossy", "orbitkid"], []]);

  // developers can't invite, remove each other or the owner
  assert.equal((await invite("newperson", "b")).status, 403);
  assert.equal((await call("DELETE", `/${id}/developers/orbitkid`, "b")).status, 403);
  assert.equal((await call("DELETE", `/${id}/developers/mossy`, "c")).status, 403);
  assert.equal((await call("DELETE", `/${id}/developers/orbitkid`, "a")).status, 404);
  assert.equal((await call("POST", `/${id}/leave`, "a", {})).status, 403);
  assert.equal((await call("DELETE", "/" + id, "b")).status, 403);

  assert.equal((await call("DELETE", `/${id}/developers/mossy`, "a")).status, 200);
  assert.equal((await save("b", saved.data.updated)).status, 403);
  await invite("mossy");
  assert.equal((await call("POST", `/${id}/leave`, "b", {})).status, 200);
  assert.equal((await call("POST", `/${id}/join`, "b", {})).status, 403);
  assert.deepEqual(await list(), [["orbitkid"], []]);
  close();
});

test("handing a program over", async () => {
  const { call, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "x", files })).data;
  const status = async (method: string, path: string, who: string, body = {}) => (await call(method, path, who, body)).status;
  const offer = (name: string, who = "a") => status("PUT", `/${id}/owner`, who, { name });
  const look = async (who: string) => (await call("GET", `/${id}/developers`, who)).data;
  const offered = async (who: string) => (await look(who)).people.filter((p: any) => p.offered).map((p: any) => p.name);
  const owner = async () => (await look("")).people.find((p: any) => p.isOwner).name;
  for (const [who, name] of [["b", "mossy"], ["c", "newperson"]] as const) {
    await call("POST", `/${id}/developers`, "a", { names: [name] });
    if (who === "b") assert.equal(await offer(name), 403); // not a developer yet
    await call("POST", `/${id}/join`, who, {});
  }
  await call("POST", "/teams", "a", { name: "Rockets" });
  await call("POST", "/teams/Rockets/programs", "a", { ids: [id] });

  assert.deepEqual([await offer("mossy", "b"), await offer("orbitkid"), await offer("nobody"), await offer("mossy", "")], [403, 403, 403, 403]);
  assert.deepEqual([await offer("newperson"), await offer("mossy")], [200, 200]); // only the last one counts
  assert.deepEqual([await offered("a"), await offered("b"), await offered("c"), await offered(""), await owner(), (await look("a")).invited], [["mossy"], ["mossy"], [], [], "orbitkid", []]);
  assert.deepEqual([(await call("GET", "/notifications", "b")).data[0].kind, (await call("GET", "/invites", "b")).data[0].owning], ["owner", 1]);
  assert.deepEqual([await status("POST", `/${id}/join`, "c"), await status("POST", `/${id}/join`, "a"), await owner()], [403, 403, "orbitkid"]);

  // saying no, and someone else trying to
  await call("DELETE", `/${id}/owner`, "c", {});
  assert.deepEqual(await offered("a"), ["mossy"]);
  await call("DELETE", `/${id}/owner`, "b", {});
  assert.deepEqual([await offered("a"), (await look("a")).people.length, await status("POST", `/${id}/join`, "b")], [[], 3, 403]);

  // saying yes. The old owner's still a developer, and can leave now
  await offer("mossy");
  assert.deepEqual([await status("POST", `/${id}/join`, "b"), await owner(), await offered("b"), (await look("")).people.length], [200, "mossy", [], 3]);
  assert.deepEqual([(await call("GET", "/teams/Rockets", "a")).data.programs, await offer("newperson"), await status("DELETE", "/" + id, "a"), await status("POST", `/${id}/leave`, "b"), await status("POST", `/${id}/leave`, "a")], [[], 403, 403, 403, 200]);

  // leaving or being blocked takes the offer back
  await offer("newperson", "b");
  await call("PUT", "/people/mossy/block", "c", {});
  assert.deepEqual([await offered("b"), await offer("newperson", "b")], [[], 403]);
  close();
});

test("badges on comments", async () => {
  const { call, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "x", files })).data;
  for (const [path, to] of [["/teams", { name: "Rockets" }], ["/teams/Rockets/invites", { names: ["newperson"] }], [`/${id}/developers`, { names: ["mossy"] }]] as const) await call("POST", path, "a", to);
  await call("POST", "/teams/Rockets/join", "c", {});
  await call("POST", `/${id}/join`, "b", {});
  const say = async (who: string, on: string) => { const { developer, team } = (await call("POST", on + "/comments", who, { text: "hi" })).data; return [developer, team]; };
  const look = async (on: string) => (await call("GET", on + "/comments")).data.sort((a: any, b: any) => a.id - b.id).map((c: any) => [c.developer, c.team]);
  assert.deepEqual([await say("a", "/" + id), await say("b", "/" + id), await say("c", "/" + id)], [[1, 0], [1, 0], [0, 0]]);
  await call("POST", "/teams/Rockets/programs", "a", { ids: [id] });
  assert.deepEqual(await look("/" + id), [[1, 1], [1, 0], [0, 1]]);
  const post = "/posts/" + (await call("POST", "/posts", "a", { text: "news", team: "Rockets" })).data.id, plain = "/posts/" + (await call("POST", "/posts", "a", { text: "mine" })).data.id;
  assert.deepEqual([await say("b", post), await say("c", post), await say("c", plain)], [[0, 0], [0, 1], [0, 0]]);
  close();
});

test("pins, and changing the program on a post", async () => {
  const { call, db, close } = await start();
  const made = async (name: string, who = "a") => { db.exec("UPDATE programs SET created = 0, updated = 0; UPDATE developers SET updated = 0"); return (await call("POST", "/", who, { name, files: { "index.html": name } })).data.id as string; };
  const one = await made("pin one"), two = await made("pin two"), theirs = await made("not yours", "c");
  const pinned = async () => (await call("GET", "/people/orbitkid")).data.programs.filter((p: any) => p.pinned).map((p: any) => p.id);
  assert.deepEqual(await pinned(), []);
  assert.equal((await call("PUT", `/${one}/pin`, "a")).status, 200);
  for (const who of ["c", ""]) for (const way of ["PUT", "DELETE"]) assert.equal((await call(way, `/${one}/pin`, who)).status, 403);
  assert.deepEqual(await pinned(), [one]);
  assert.equal((await call("DELETE", `/${one}/pin`, "a")).status, 200);
  assert.deepEqual(await pinned(), []);

  const { id } = (await call("POST", "/posts", "a", { text: "look", program: one })).data;
  const change = async (body: object, who = "a") => (await call("PATCH", "/posts/" + id, who, { text: "look", ...body })).status;
  const program = async () => (await call("GET", "/posts?by=orbitkid", "a")).data.find((p: any) => p.id === id).program;
  assert.equal(await change({}), 200);
  assert.equal(await program(), one);
  assert.equal(await change({ program: two }), 200);
  assert.equal(await program(), two);
  assert.equal(await change({ program: theirs }), 403);
  assert.equal(await change({ program: null }, "c"), 403);
  assert.equal(await change({ program: 5 }), 400);
  db.exec(`DELETE FROM developers WHERE program = '${two}'`);
  assert.equal(await change({ text: "still there", program: two }), 200);
  assert.equal(await program(), two);
  assert.equal(await change({ program: null }), 200);
  assert.equal(await program(), null);
  close();
});

test("someone's posts and comments", async () => {
  const { call, db, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "x", files })).data;
  const post = (await call("POST", "/posts", "b", { text: "one" })).data.id;
  const liked = (await call("POST", "/posts", "a", { text: "liked" })).data.id;
  await call("POST", "/posts", "a", { text: "newest" });
  const first = (await call("POST", `/${id}/comments`, "a", { text: "top" })).data.id;
  await call("POST", `/posts/${post}/comments`, "a", { text: "on a post" });
  await call("POST", `/${id}/comments`, "a", { text: "answer", parent: first });
  const gone = (await call("POST", `/${id}/comments`, "a", { text: "gone" })).data.id;
  await call("DELETE", `/${id}/comments/${gone}`, "a");
  await call("PATCH", `/posts/${liked}`, "b", { vote: 1 });
  await call("PATCH", `/${id}/comments/${first}`, "b", { vote: 1 });
  db.exec("UPDATE posts SET created = created - 100 + id; UPDATE comments SET created = created - 100 + id");
  const posted = async (q: string) => (await call("GET", "/posts?by=" + q)).data.map((p: any) => p.text);
  assert.deepEqual([await posted("orbitkid"), await posted("ORBITKID&sort=top"), await posted("nobody")], [["newest", "liked"], ["liked", "newest"], []]);
  const said = async (q = "", who = "") => (await call("GET", "/people/orbitkid/comments" + q, who)).data;
  assert.deepEqual((await said()).comments.map((c: any) => [c.text, c.programName ?? c.postBy, c.reply, c.score]), [["answer", "x", 1, 1], ["on a post", "mossy", 0, 1], ["top", "x", 0, 2]]);
  assert.deepEqual([(await said("?sort=top")).comments[0].text, (await said()).more, (await said("?page=1")).comments, (await said("?page=-5")).comments.length], ["top", false, [], 3]);
  await call("POST", `/${id}/comments/${first}/report`, "b", { reason: "Spam" });
  assert.deepEqual([(await said("", "b")).comments.length, (await call("GET", "/people/orbitkid")).data.programs[0].isFork], [2, 0]);
  close();
});

test("60 new programs a day, counting forks", async () => {
  const { call, db, close } = await start();
  const { id, updated } = (await call("POST", "/", "a", { name: "x", files })).data;
  const make = async (who: string) => (await call("POST", "/", who, { name: "x", files })).status, fork = async (who: string) => (await call("POST", `/${id}/fork`, who, {})).status;
  db.exec("WITH n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 58) INSERT INTO programs (owner, name) SELECT 'a', 'x' FROM n");
  assert.deepEqual([await fork("a"), await fork("a"), await make("a"), await make("b")], [201, 429, 429, 201]);
  assert.equal((await call("PUT", `/${id}/files`, "a", { base: updated, files })).status, 200); // saving still works
  db.exec("UPDATE programs SET created = created - 86400001 WHERE id = (SELECT id FROM programs WHERE owner = 'a' LIMIT 1)");
  assert.deepEqual([await make("a"), await make("a")], [201, 429]);
  close();
});

test("merge", () => {
  const go = (base: object, now: object, theirs: object, keep: "now" | "theirs" = "theirs") => {
    const [a, b, c] = [base, now, theirs].map(f => new Map<string, string>(Object.entries(f)));
    const { files, clashes } = merge(a!, b!, c!, keep);
    return [Object.fromEntries(files), clashes];
  };
  assert.deepEqual(go({ a: "1", b: "1" }, { a: "1", b: "1", mine: "" }, { a: "2" }), [{ a: "2", mine: "" }, []]);
  assert.deepEqual(go({ a: "1\n2\n3" }, { a: "x\n2\n3" }, { a: "y\n2\nz" }), [{ a: "y\n2\nz" }, ["a"]]);
  assert.deepEqual(go({ a: "1\n2\n3\n4" }, { a: "x\n2\n3\n4" }, { a: "y\n2\n3\nz" }, "now"), [{ a: "x\n2\n3\nz" }, ["a"]]);
  assert.deepEqual(go({ a: "1" }, {}, { a: "2" }, "now"), [{}, ["a"]]);
  assert.deepEqual(go({ a: "1" }, { a: "2" }, {}), [{}, ["a"]]);
  assert.deepEqual(go({}, { a: "same" }, { a: "same" }), [{ a: "same" }, []]);
  assert.deepEqual(go({ "a.blocks": "1\n2\n3" }, { "a.blocks": "x\n2\n3" }, { "a.blocks": "1\n2\nz" }), [{ "a.blocks": "1\n2\nz" }, ["a.blocks"]]);
});

test("two people's saves combine by what's around a line, not its number", () => {
  const code = Array.from({ length: 40 }, (_, i) => "line " + i), text = (l: string[]) => l.join("\n");
  const go = (now: string[], mine: string[], base = code) => {
    const { files, clashes } = merge(new Map([["a", text(base)]]), new Map([["a", text(now)]]), new Map([["a", text(mine)]]), "theirs");
    return [files.get("a"), clashes.length];
  };
  const top = Array.from({ length: 50 }, (_, i) => "new " + i);
  assert.deepEqual(go([...top, ...code], code.with(35, "mine")), [text([...top, ...code.with(35, "mine")]), 0]);
  assert.deepEqual(go(code.slice(20), code.with(35, "mine")), [text(code.with(35, "mine").slice(20)), 0]);
  assert.deepEqual(go(code.with(5, "same"), code.with(5, "same").with(30, "mine")), [text(code.with(5, "same").with(30, "mine")), 0]);
  assert.equal(go(code.with(5, "theirs"), code.with(5, "mine"))[1], 1);
  assert.equal(go(code.toSpliced(5, 1), code.with(5, "mine"))[1], 1);
  // the same code twice, and each of you changes a different one
  const twice = ["{", "  x", "}", "", "{", "  x", "}"];
  assert.deepEqual(go(twice.with(1, "  a"), twice.with(5, "  b"), twice), [text(twice.with(1, "  a").with(5, "  b")), 0]);
  assert.deepEqual(merge(new Map([["a", "1\r\n2\r\n3"]]), new Map([["a", "x\r\n2\r\n3"]]), new Map([["a", "1\n2\ny"]]), "now").clashes, []);
});

test("edits only change the lines that are different", () => {
  const apply = (from: string, to: string) => edits(from, to).reduceRight((t, e) => t.slice(0, e.from) + e.insert + t.slice(e.to), from);
  let seed = 1;
  const roll = (n: number) => (seed = seed * 48271 % 2147483647) % n, make = () => Array.from({ length: roll(7) }, () => ["", "a", "b", "cc"][roll(4)]).join("\n");
  for (let i = 0; i < 5000; i++) {
    const from = make(), to = make();
    assert.equal(apply(from, to), to, JSON.stringify([from, to]));
    const all = edits(from, to);
    assert.ok(all.every((e, i) => e.from >= (all[i - 1]?.to ?? 0) && e.to <= from.length), JSON.stringify([from, to]));
  }
  assert.deepEqual(edits("a\nb\nc\nd", "x\nb\nc\ny"), [{ from: 0, to: 2, insert: "x\n" }, { from: 6, to: 7, insert: "y" }]);
});

test("files from strangers get checked", () => {
  assert.equal(filesError(Object.entries(files)), undefined);
  assert.equal(filesError([["a/", ""], ["a/b/", ""], ["a/b/c.js", "x"]]), undefined);
  for (const bad of [[["", "x"]], [["/x", "x"]], [["a//b", "x"]], [["a/../b", "x"]], [["a", 5]], [["a/", "text"]], [["a", "\0"]], [["A.js", ""], ["a.js", ""]], [["a", ""], ["a/b", ""]], [["a", ""], ["a/", ""]]] as [string, unknown][][])
    assert.ok(filesError(bad), JSON.stringify(bad));
});

test("sameFiles", () => {
  const a = new Map([["x", "1"], ["y", ""]]);
  assert.ok(sameFiles(a, new Map([["y", ""], ["x", "1"]])));
  for (const b of [[["x", "1"]], [["x", "2"], ["y", ""]], [["x", "1"], ["z", ""]]] as [string, string][][]) assert.ok(!sameFiles(a, new Map(b)));
});

test("thumbnails", async () => {
  const { call, close } = await start();
  const made = (await call("POST", "/", "a", { name: "x", files, thumb: "/9j/one=" })).data;
  const look = async (id: string) => (await call("GET", "/" + id)).data;
  const first = (await look(made.id)).img;
  assert.match(first, /\/thumb\?\d+$/);

  const save = async (more: object) => call("PUT", `/${made.id}/files`, "a", { files, base: (await look(made.id)).updated, ...more });
  assert.equal((await save({ thumb: "<svg>" })).status, 200);
  assert.equal((await look(made.id)).img, first);
  await save({ thumb: "/9j/two=" });
  assert.notEqual((await look(made.id)).img, first);

  const fork = (await call("POST", `/${made.id}/fork`, "b", {})).data.id;
  assert.ok((await look(fork)).img);
  const plain = (await call("POST", "/", "a", { name: "y", files })).data.id;
  assert.equal((await look(plain)).img, "");
  assert.equal((await look((await call("POST", `/${plain}/fork`, "b", {})).data.id)).img, "");
  close();
});

test("thumbs-up", async () => {
  const { call, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "x", files })).data;
  const like = async (who: string, method = "PUT") => (await call(method, `/${id}/like`, who, {})).status;
  const look = async (who: string) => { const { likes, liked } = (await call("GET", "/" + id, who)).data; return [likes, liked]; };
  assert.deepEqual(await look("a"), [1, false]);
  assert.deepEqual([await like(""), await like("nameless"), await like("a")], [401, 403, 403]);
  await like("b");
  await like("b");
  await like("c");
  assert.deepEqual([await look("b"), await look("a")], [[3, true], [3, false]]);
  await like("b", "DELETE");
  assert.deepEqual(await look("b"), [2, false]);

  // one from before you were a developer goes away
  await call("POST", `/${id}/developers`, "a", { names: ["newperson"] });
  assert.deepEqual(await look("c"), [2, true]);
  await call("POST", `/${id}/join`, "c", {});
  assert.deepEqual(await look("c"), [1, false]);
  close();
});

test("Community", async () => {
  const { call, db, close } = await start();
  const add = (id: string, created: number) => db.prepare("INSERT INTO programs (id, owner, name, created) VALUES (?, 'a', ?, ?)").run(id, id, created);
  const like = (id: string, person: string, created: number) => db.prepare("INSERT INTO likes (program, person, created) VALUES (?, ?, ?)").run(id, person, created);
  const list = async (query: string) => { const { programs, more } = (await call("GET", "/?" + query)).data; return [programs.map((p: any) => p.id).join(" "), more]; };
  const now = Date.now(), old = now - 30 * 86400000;
  add("classic", 1); add("again", 2); add("new", 3);
  like("classic", "b", old); like("classic", "c", old); like("again", "b", now);
  assert.deepEqual(await list("sort=trending"), ["again new classic", false]);
  assert.deepEqual(await list("sort=recent"), ["new again classic", false]);
  assert.deepEqual(await list("sort=top"), ["classic again new", false]);
  assert.deepEqual(await list("sort=constructor&page=-1"), ["again new classic", false]);

  for (let i = 0; i < 22; i++) add("more" + i, 10 + i);
  assert.equal((await list("sort=recent"))[1], true);
  assert.deepEqual(await list("sort=recent&page=1"), ["classic", false]);
  close();
});

test("your picture and programs", async () => {
  const { call, close } = await start();
  const me = async (who: string) => (await call("GET", "/me", who)).data;
  assert.deepEqual([await me(""), await me("nameless")], [{ signedIn: false }, { signedIn: true }]);
  const { id } = (await call("POST", "/", "a", { name: "x", files, thumb: "/9j/one=" })).data;
  const plain = (await call("POST", "/", "a", { name: "y", files })).data.id;
  const pick = async (who: string, name: string, picture: string) => { await call("PUT", "/me", who, { name, picture }); return (await me(who)).img; };
  assert.ok(await pick("a", "orbitkid", id));
  assert.deepEqual((await me("a")).programs.map((p: any) => p.name).sort(), ["x", "y"]);
  assert.equal(await pick("b", "mossy", id), null);
  assert.equal(await pick("a", "orbitkid", plain), null);
  close();
});

test("moderators and devs need two-step sign-in", async () => {
  const { call, db, close } = await start();
  db.exec(`INSERT INTO devs VALUES ('a'); INSERT INTO moderators (person) VALUES ('b'); UPDATE people SET paid = 9e15 WHERE id = 'c'`);
  const { id } = (await call("POST", "/", "c", { name: "x", files, private: true })).data;
  db.exec(`UPDATE programs SET private = 1; INSERT INTO reports (kind, target, person, reason, created) VALUES ('program', '${id}', 'a', 'Spam', 0)`);
  const all = async () => [await call("GET", "/dev/promos", "a"), await call("GET", "/reports", "b"), await call("GET", "/usernames", "b"), await call("GET", "/suspensions", "b"), await call("GET", `/${id}`, "b")].map(r => r.status);
  assert.deepEqual(await all(), [200, 200, 200, 200, 200]);
  db.exec(`UPDATE "user" SET twoFactorEnabled = 0`);
  assert.deepEqual(await all(), [403, 403, 403, 403, 404]);
  const me = (await call("GET", "/me", "b")).data;
  assert.deepEqual([me.moderator, me.twoStep], ["mossy", 0]);
  close();
});

test("the dev page is only for devs", async () => {
  const { call, db, close } = await start(), code = "x".repeat(20);
  db.exec("INSERT INTO devs VALUES ('a'); INSERT INTO moderators (person) VALUES ('b')");
  for (const who of ["", "b", "c"]) for (const method of ["GET", "POST", "DELETE"]) assert.equal((await call(method, "/dev/promos", who, method === "GET" ? undefined : { code })).status, 404);
  assert.deepEqual([(await call("GET", "/me", "a")).data.dev, (await call("GET", "/me", "b")).data.dev], [1, 0]);
  for (const bad of ["short", "has a space in the middle of it", 5, "x".repeat(201)]) assert.equal((await call("POST", "/dev/promos", "a", { code: bad })).status, 400);
  const bad = [{ percent: 0 }, { percent: 101 }, { percent: 5.5 }, { percent: "50" }, { months: 0 }, { months: 121 }, { every: "week" }, { ends: 5 }, { uses: 0 }, { fresh: 1 }, { note: "x".repeat(301) },
    { percent: 76 }, { percent: 76, every: "month" }, { percent: 97, every: "year" }]; // the last three are less than Stripe can charge
  for (const b of bad) assert.equal((await call("POST", "/dev/promos", "a", { code, percent: 100, ...b })).status, 400, JSON.stringify(b));
  const ends = Date.now() + 1e6, all = { code, percent: 95, months: 3, every: "year", ends, uses: 2, fresh: true, note: " hi " };
  assert.deepEqual([(await call("POST", "/dev/promos", "a", all)).status, (await call("POST", "/dev/promos", "a", all)).status], [200, 409]);
  const { created, ...row } = (await call("GET", "/dev/promos", "a")).data[0];
  assert.deepEqual(row, { ...all, note: "hi", fresh: 1, used: 0 });
  db.exec(`INSERT INTO promo_uses VALUES ('${code}', 'c')`);
  const list = async () => (await call("GET", "/dev/promos", "a")).data.map((p: any) => [p.code, p.used]);
  assert.deepEqual(await list(), [[code, 1]]);
  await call("DELETE", "/dev/promos", "a", { code });
  assert.deepEqual(await list(), []);

  for (const who of ["", "b", "c"]) for (const method of ["GET", "PUT"]) assert.equal((await call(method, "/dev/sign-ups", who, method === "GET" ? undefined : { open: true })).status, 404);
  const at = async () => (await call("GET", "/dev/sign-ups", "a")).data.at;
  assert.equal(await at(), Date.UTC(2027, 0, 1, 5));
  assert.equal((await call("PUT", "/dev/sign-ups", "a", { open: "yes" })).status, 400);
  await call("PUT", "/dev/sign-ups", "a", { open: false });
  assert.equal(await at(), null);
  await call("PUT", "/dev/sign-ups", "a", { open: true });
  assert.ok(await at() <= Date.now());
  for (const who of ["", "b", "c"]) for (const method of ["GET", "POST", "DELETE"]) assert.equal((await call(method, "/dev/invites", who, method === "GET" ? undefined : {})).status, 404);
  for (const bad of [{ codes: 0 }, { codes: 51 }, { codes: 1.5 }, { codes: "2" }, { uses: 0 }, { uses: 1001 }, { uses: null }]) assert.equal((await call("POST", "/dev/invites", "a", bad)).status, 400, JSON.stringify(bad));
  assert.equal((await call("POST", "/dev/invites", "a", { codes: 3, uses: 2 })).status, 200);
  const made = async () => (await call("GET", "/dev/invites", "a")).data, [first] = await made();
  for (const [id, yes] of [["d", 0], ["e", 1]] as const) db.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt, invite) VALUES (?1, '', ?1, ?2, 0, 0, ?3)`).run(id, yes, first.code);
  assert.deepEqual((await made()).map((i: any) => [i.uses, i.used]), [[2, 1], [2, 0], [2, 0]]); // only confirmed ones count
  await call("DELETE", "/dev/invites", "a", { code: first.code });
  assert.equal((await made()).length, 2);
  close();
});

test("color presets", async () => {
  const { call, close } = await start();
  const side = { main: "#112233", accent: "#445566", bg: "#ffffff", card: "#eeeeee" }, one = { id: "x-1", name: "Mine", light: side, dark: side };
  const save = async (colors: unknown, who = "a") => (await call("PUT", "/me/colors", who, { colors: typeof colors === "string" ? colors : JSON.stringify(colors) })).status;
  const mine = async (who = "a") => (await call("GET", "/me", who)).data.colors;
  assert.equal(await mine(), null);
  assert.equal(await save({ on: "x-1", mine: [{ ...one, extra: 1 }] }), 200);
  assert.deepEqual([JSON.parse(await mine()), await mine("b")], [{ on: "x-1", mine: [one] }, null]);
  const newer = { ...side, second: "#f2c14e" }; // the one above is from before there was a secondary
  assert.deepEqual([await save({ on: "x-1", mine: [{ ...one, dark: newer }] }), JSON.parse(await mine()).mine[0].dark], [200, newer]);
  const bad = [{ ...side, second: "gold" }, { ...side, bg: "red;}" }, { ...side, bg: '#fff"><b' }, {}].map(light => ({ on: "x-1", mine: [{ ...one, light }] }));
  for (const colors of [...bad, "nope", "null", { on: "x-1" }, { on: '"', mine: [] }, { on: "x-1", mine: Array(11).fill(one) }, { on: "x-1", mine: [{ ...one, name: " " }] }]) assert.equal(await save(colors), 400);
  assert.deepEqual([await save({ on: "x-1", mine: Array(10).fill({ ...one, name: "w".repeat(30), id: "x".repeat(36) }) }), await save({ on: "sunset", mine: [] }, ""), await save({ on: "sunset", mine: [] }, "nameless")], [200, 401, 403]);
  close();
});

test("agreeing again when the Terms change", async () => {
  const { terms } = await import("../src/terms.ts"), { call, db, close } = await start();
  db.exec(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt, terms) VALUES ('a', '', 'a@x', 1, 0, 0, '2020-01-01'), ('b', '', 'b@x', 1, 0, 0, '${terms}'), ('c', '', 'c@x', 1, 0, 0, NULL)`);
  const asked = async () => Promise.all(["a", "b", "c"].map(async who => !!(await call("GET", "/me", who)).data.agree));
  assert.deepEqual(await asked(), [true, false, true]);
  assert.equal((await call("POST", "/me/agree", "a", { terms: "2020-01-01" })).status, 409); // an old tab
  assert.equal((await call("POST", "/me/agree", "", { terms })).status, 401);
  assert.deepEqual(await asked(), [true, false, true]);
  db.exec("INSERT INTO suspensions (person, created) VALUES ('a', 0)"); // still gets to agree
  assert.equal((await call("POST", "/me/agree", "a", { terms })).status, 200);
  assert.deepEqual(await asked(), [false, false, true]);
  close();
});

test("comments", async () => {
  const { call, db, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "x", files })).data;
  const other = (await call("POST", "/", "a", { name: "y", files })).data.id;
  const at = `/${id}/comments`;
  const say = (who: string, text: string, parent?: number, to = at) => call("POST", to, who, { text, parent });
  const change = async (who: string, n: number, body: object) => (await call("PATCH", `${at}/${n}`, who, body)).status;
  const look = async (who = "") => new Map<number, any>((await call("GET", at, who)).data.map((c: any) => [c.id, c]));

  assert.deepEqual([(await say("", "hi")).status, (await say("nameless", "hi")).status, (await say("b", "  ")).status, (await say("b", "x".repeat(2001))).status], [401, 403, 400, 400]);
  const first = (await say("b", " hi ")).data.id, reply = (await say("a", "hello", first)).data.id;
  assert.deepEqual([(await look()).get(first).text, (await look()).get(reply).parent, (await look()).get(reply).by], ["hi", first, "orbitkid"]);
  assert.equal((await say("b", "too deep", reply)).status, 403);
  assert.equal((await say("b", "wrong program", first, `/${other}/comments`)).status, 403);
  assert.equal((await call("PATCH", `/${other}/comments/${first}`, "a", { vote: 1 })).status, 403);

  // votes, one each and never on your own
  assert.deepEqual([await change("b", first, { vote: 1 }), await change("", first, { vote: 1 }), await change("a", first, { vote: 5 })], [403, 403, 400]);
  await change("a", first, { vote: 1 });
  await change("a", first, { vote: -1 });
  await change("c", first, { vote: 1 });
  const votes = async (who: string) => { const { up, down, vote } = (await look(who)).get(first); return [up, down, vote]; };
  assert.deepEqual([await votes("a"), await votes("b")], [[1, 0, -1], [1, 1, null]]);
  await change("a", first, { vote: 0 });
  assert.deepEqual(await votes("a"), [1, 0, null]);

  // only the right people
  assert.deepEqual([await change("a", first, { text: "no" }), await change("b", first, { pinned: true }), await change("b", first, { locked: true }), await change("a", reply, { pinned: true })], [403, 403, 403, 403]);
  assert.deepEqual([await change("b", first, { text: "edited" }), await change("a", first, { pinned: true }), await change("a", first, { locked: true }), await change("b", first, { muted: true }), await change("b", first, { muted: true })], [200, 200, 200, 200, 200]);
  const now = (await look("b")).get(first);
  assert.deepEqual([now.text, !!now.edited, now.pinned, now.locked, now.muted, (await look("a")).get(first).muted], ["edited", true, 1, 1, 1, 0]);
  assert.deepEqual([(await say("b", "locked out", first)).status, (await say("a", "still in", first)).status], [403, 201]);
  await change("b", first, { muted: false });
  assert.equal((await look("b")).get(first).muted, 0);

  const report = async (who: string, reason?: string) => (await call("POST", `${at}/${first}/report`, who, { reason })).status;
  assert.deepEqual([await report("c"), await report("b", "Spam"), await report("", "Spam"), await report("c", "Spam"), await report("c", "Mean")], [400, 403, 403, 200, 200]);
  assert.deepEqual([(await look("c")).get(first).reported, (await look("a")).get(first).reported, db.prepare("SELECT count(*) AS n FROM reports").get()!.n], [1, 0, 1]);

  // deleting leaves a gap while it has replies, and the words are really gone
  const remove = async (who: string, n: number) => (await call("DELETE", `${at}/${n}`, who)).status;
  const alone = (await say("b", "bye")).data.id;
  assert.deepEqual([await remove("a", alone), await remove("b", alone), await remove("b", first), await remove("b", first)], [403, 200, 200, 403]);
  const left = await look();
  assert.deepEqual([left.has(alone), left.get(first).text, left.get(first).by, left.get(first).deleted], [false, "", null, 1]);
  assert.equal((await call("GET", "/" + id)).data.comments, 2);
  for (const [n, c] of left) if (c.parent) await remove("a", n);
  assert.equal((await look()).size, 0);

  for (let i = 0; i < 10; i++) await say("c", "spam");
  assert.equal((await say("c", "spam")).status, 429);
  close();
});

test("posts", async () => {
  const { call, db, close } = await start();
  const program = (await call("POST", "/", "a", { name: "x", files })).data.id;
  const write = (who: string, text: string, program?: string) => call("POST", "/posts", who, { text, program });
  const change = async (who: string, id: number, body: object) => (await call("PATCH", "/posts/" + id, who, body)).status;
  db.exec("INSERT INTO follows (person, follows) VALUES ('b', 'a'), ('c', 'a')");
  const list = async (who = "", query = "") => new Map<number, any>((await call("GET", "/posts" + query, who)).data.map((p: any) => [p.id, p]));

  assert.deepEqual([(await write("", "hi")).status, (await write("nameless", "hi")).status, (await write("a", " ")).status, (await write("b", "mine now", program)).status], [401, 403, 400, 403]);
  const id = (await write("a", " look ", program)).data.id, plain = (await write("b", "hello")).data.id;
  const { text, by, programName, programBy, count } = (await list("", "?post=" + id)).get(id);
  assert.deepEqual([text, by, programName, programBy, count, (await list("b")).get(plain).program], ["look", "orbitkid", "x", "orbitkid", 0, null]);

  assert.deepEqual([await change("a", id, { vote: 1 }), await change("", id, { vote: 1 }), await change("b", id, { vote: 1 }), await change("c", id, { vote: -1 })], [403, 403, 200, 200]);
  const one = async (who = "") => (await list(who, "?post=" + id)).get(id);
  const { up, down, vote } = await one("b");
  assert.deepEqual([up, down, vote], [0, 1, 1]);
  assert.deepEqual([await change("b", id, { text: "no" }), await change("a", id, { text: "edited" }), await change("b", id, { muted: true }), await change("b", id, { huh: 1 })], [403, 200, 200, 400]);
  assert.deepEqual([(await one("b")).muted, (await one("a")).muted, (await one()).text], [1, 0, "edited"]);

  // comments work the same, except nobody can lock them
  const at = `/posts/${id}/comments`;
  const said = (await call("POST", at, "b", { text: "nice" })).data.id, reply = await call("POST", at, "c", { text: "yeah", parent: said });
  assert.equal(reply.status, 201);
  const edit = async (who: string, body: object) => (await call("PATCH", `${at}/${said}`, who, body)).status;
  assert.deepEqual([await edit("a", { pinned: true }), await edit("b", { pinned: true }), await edit("a", { locked: true }), await edit("c", { vote: 1 })], [200, 403, 403, 200]);
  assert.equal((await call("POST", "/posts/999/comments", "b", { text: "lost" })).status, 403);
  assert.equal((await call("PATCH", `/posts/${plain}/comments/${said}`, "c", { vote: 1 })).status, 403);
  assert.deepEqual([(await call("GET", at)).data.length, (await call("GET", `/${program}/comments`)).data.length, (await one()).count], [2, 0, 2]);

  // hidden and reported ones only show from a link
  await change("c", id, { hidden: true });
  assert.deepEqual([(await list("c")).has(id), (await list("b")).has(id), (await list("c", "?post=" + id)).has(id), (await list("c", "?comment=" + said)).get(id).linked], [false, true, true, 1]);
  await change("c", id, { hidden: false });
  const report = async (who: string) => (await call("POST", `/posts/${id}/report`, who, { reason: "Spam" })).status;
  assert.deepEqual([(await list("c")).has(id), await report("a"), await report("c"), await report("c"), (await list("c")).has(id)], [true, 403, 200, 200, false]);

  await call("DELETE", "/" + program, "a");
  assert.equal((await one()).program, null);
  const remove = async (who: string) => (await call("DELETE", "/posts/" + id, who)).status;
  assert.deepEqual([await remove("b"), await remove("a"), await remove("a")], [403, 200, 403]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM comments").get()!.n, 0);
  await write("b", "2"); await write("b", "3");
  assert.equal((await write("b", "4")).status, 429);
  close();
});

test("following a team puts its posts in your News", async () => {
  const { call, close } = await start();
  await call("POST", "/teams", "c", { name: "Rockets" });
  await call("POST", "/posts", "c", { text: "team", team: "Rockets" });
  const follow = async (method: string, who: string, name = "Rockets") => (await call(method, `/teams/${name}/follow`, who, {})).status;
  const look = async () => { const { followers, following } = (await call("GET", "/teams/Rockets", "a")).data; return [followers, following, (await call("GET", "/posts", "a")).data.length]; };
  assert.deepEqual([await follow("PUT", ""), await follow("PUT", "nameless"), await follow("PUT", "a", "Nope"), await look()], [401, 403, 404, [0, 0, 0]]);
  assert.deepEqual([await follow("PUT", "a"), await follow("PUT", "a"), await look()], [200, 200, [1, 1, 1]]);
  const listed = async (who: string) => (await call("GET", "/people/orbitkid", who)).data.followedTeams.map((t: any) => [t.name, t.you]);
  assert.deepEqual([await listed("a"), await listed("b")], [[["Rockets", 1]], [["Rockets", 0]]]);
  assert.deepEqual([await follow("DELETE", "a"), await look()], [200, [0, 0, 0]]);
  close();
});

test("only people you said yes to see when you're online", async () => {
  const { call, db, close } = await start();
  const sees = async (who: string) => !!(await call("GET", "/people/mossy/card", who)).data.online;
  const all = async () => [await sees(""), await sees("a"), await sees("b"), await sees("c")];
  await call("GET", "/notifications", "b");
  assert.deepEqual(await all(), [false, false, false, false]);

  await call("PUT", "/people/mossy/follow", "a", { level: 1 });
  assert.equal(await sees("a"), false); // following isn't enough on its own
  await call("PUT", "/people/orbitkid/follow", "b", { level: 1 });
  assert.deepEqual(await all(), [false, true, false, false]);

  await call("POST", "/teams", "c", { name: "Rockets", open: true });
  await call("POST", "/teams/Rockets/join", "b", {});
  assert.equal(await sees("c"), false); // anyone can join an open one
  db.exec("UPDATE teams SET open = 0");
  assert.equal(await sees("c"), true);
  assert.deepEqual((await call("GET", "/teams/Rockets", "c")).data.members.map((m: any) => m.online), [0, 1]);
  await call("PUT", "/people/mossy/block", "c", {});
  assert.equal(await sees("c"), false);

  await call("PUT", "/me/online", "b", { on: false });
  await call("GET", "/notifications", "b");
  assert.deepEqual([await sees("a"), db.prepare("SELECT online FROM people WHERE id = 'b'").get()!.online], [false, null]);
  assert.equal((await call("PUT", "/me/online", "b", { on: "yes" })).status, 400);
  await call("PUT", "/me/online", "b", { on: true });
  await call("GET", "/notifications", "b");
  assert.equal(await sees("a"), true);
  db.exec("UPDATE people SET online = online - 200000 WHERE id = 'b'");
  assert.equal(await sees("a"), false);
  close();
});

test("switching accounts", async () => {
  const { db, call: plain, close } = await start(), d1 = fakeD1(db), mail: string[] = [];
  for (const id of "abcde") {
    if (id > "c") db.exec(`INSERT INTO people (id, name) VALUES ('${id}', '${id === "d" ? "alt" : "runthisthing"}')`);
    db.exec(`INSERT OR IGNORE INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('${id}', '', '${id}@x', 1, 0, 0);
      INSERT INTO session (id, expiresAt, token, createdAt, updatedAt, userId, ipAddress) VALUES ('s${id}', 9e15, 't${id}', 0, 0, '${id}', '1.1.1.${id.charCodeAt(0)}')`);
  }
  const seatOf = async (req: express.Request) => { const s = db.prepare("SELECT * FROM session WHERE id = ?").get("s" + req.get("who")) as any; return s && { session: s.id, person: s.userId, acting: s.acting }; };
  const switched = async (req: express.Request) => switchedTo(d1, await seatOf(req)), userId = async (req: express.Request) => await switched(req) ?? (await seatOf(req))?.person;
  const setup = { site: "http://x", send: async (to: string) => { mail.push(to); } }, signedIn = notSwitched(d1, seatOf);
  const server = express().use(express.json(), sameAccount(d1, userId)).use("/upgrade", signedIn, (_req, res) => { res.json({}); }).use(suspended(d1, userId), switching(d1, seatOf, setup), people(d1, userId, { ...setup, accounts: async req => accounts(d1, await seatOf(req)) }))
    .use("/posts", posts(d1, userId, async req => await switched(req) && (await seatOf(req))!.person), comments(d1, userId, "post")).use(programs(d1, userId, 0)).listen(0);
  const call = async (method: string, path: string, who = "", body?: object, headers = {}) => {
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, { method, headers: { who, "Content-Type": "application/json", ...headers }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json().catch(() => undefined) as any };
  };
  const status = async (...about: Parameters<typeof call>) => (await call(...about)).status, me = async (who: string) => (await call("GET", "/me", who)).data;
  const go = (who: string, name: string) => status("POST", "/switch", who, { name });
  db.exec("UPDATE people SET paid = 9e15 WHERE id IN ('a', 'b')");

  // nobody gets in without being asked and saying yes
  assert.deepEqual([await go("a", "alt"), await go("a", "nobody"), await go("", "alt"), await go("a", "")], [403, 403, 401, 403]);
  assert.equal(await status("PUT", "/switch/alt", "a"), 404);
  assert.deepEqual([await status("POST", "/switchers", "", { names: ["orbitkid"] }), await status("POST", "/switchers", "d", { names: ["alt"] }), await status("POST", "/switchers", "d", { names: ["nobody"] }), await status("POST", "/switchers", "d", {})], [401, 403, 404, 400]);
  assert.equal(await status("POST", "/switchers", "d", { names: ["orbitkid"] }), 201);
  assert.equal(await go("a", "alt"), 403);
  assert.equal(await go("d", "orbitkid"), 403); // it only goes one way
  assert.deepEqual([await status("PUT", "/switch/alt", "b"), await status("PUT", "/switch/orbitkid", "d")], [404, 404]); // it isn't theirs to answer

  // votes on each other's things go away, and there can't be new ones
  db.exec("INSERT INTO posts (id, author, text) VALUES (1, 'd', 'x'), (2, 'a', 'x'); INSERT INTO post_votes (post, person, vote) VALUES (1, 'a', 1), (2, 'd', 1), (1, 'c', 1); INSERT INTO comments (id, author, post, text) VALUES (1, 'd', 1, 'x')");
  assert.equal(await status("PUT", "/switch/alt", "a"), 200);
  assert.deepEqual(mail, ["d@x"]);
  assert.deepEqual(db.prepare("SELECT person FROM post_votes").all().map((v: any) => v.person), ["c"]);
  assert.deepEqual([await status("PATCH", "/posts/1", "a", { vote: 1 }), await status("PATCH", "/posts/2", "d", { vote: 1 }), await status("PATCH", "/posts/1/comments/1", "a", { vote: 1 }), await status("PATCH", "/posts/1", "b", { vote: 1 })], [403, 403, 403, 200]);

  // switching changes who you are everywhere, only on that sign-in, and your own name goes back
  assert.deepEqual((await me("a")).accounts, [{ name: "alt", nick: "" }]);
  assert.equal(await go("a", "alt"), 200);
  const now = await me("a");
  assert.deepEqual([now.name, now.switched, now.accounts], ["alt", true, [{ name: "orbitkid", nick: "" }]]);
  assert.equal(db.prepare("SELECT userId FROM session WHERE id = 'sa'").get()!.userId, "a");
  assert.equal(await status("POST", "/posts", "a", { text: "as alt" }), 201);
  assert.deepEqual({ ...db.prepare("SELECT author, wrote FROM posts WHERE text = 'as alt'").get() }, { author: "d", wrote: "a" });

  // what takes really signing in
  assert.deepEqual([await status("POST", "/switchers", "a", { names: ["mossy"] }), await status("DELETE", "/switchers/orbitkid", "a"), await status("PUT", "/switch/alt", "a"), await status("DELETE", "/switch/alt", "a"), await status("POST", "/upgrade", "a", {})], [403, 403, 403, 403, 403]);
  assert.deepEqual((await call("GET", "/switch", "a")).data, { people: [], accounts: [] });
  assert.equal(await status("POST", "/upgrade", "d", {}), 200);

  // an old tab can't do things as the new account
  assert.deepEqual([await status("POST", "/posts", "a", { text: "x" }, { "X-Account": "orbitkid" }), await status("POST", "/posts", "a", { text: "x" }, { "X-Account": "alt" })], [409, 201]);

  // a suspended account can't do anything, but you can still get back out of it
  db.exec("INSERT INTO suspensions (person, created) VALUES ('d', 0)");
  assert.equal(await status("POST", "/posts", "a", { text: "x" }), 403);
  assert.equal(await go("a", "orbitkid"), 200);
  assert.deepEqual([(await me("a")).name, (await me("a")).switched], ["orbitkid", false]);
  db.exec("DELETE FROM suspensions; DELETE FROM posts WHERE author = 'd'");

  // everything that ends it works right away: no upgrade, two-step on theirs and not yours, and coming off the list
  const in_ = async () => (await me("a")).name === "alt";
  await go("a", "alt");
  for (const [off, on] of [["UPDATE people SET paid = 1 WHERE id = 'a'", "UPDATE people SET paid = 9e15 WHERE id = 'a'"], [`UPDATE "user" SET twoFactorEnabled = 1 WHERE id = 'd'`, `UPDATE "user" SET twoFactorEnabled = 1 WHERE id = 'a'`]] as const) {
    assert.ok(await in_(), off);
    db.exec(off);
    assert.ok(!await in_(), off);
    assert.equal(await go("a", "alt"), 403);
    db.exec(on);
    db.exec("INSERT OR IGNORE INTO session (id, expiresAt, token, createdAt, updatedAt, userId) VALUES ('sa', 9e15, 'ta', 0, 0, 'a'), ('sd', 9e15, 'td', 0, 0, 'd')"); // two-step signs you out
    assert.equal(await go("a", "alt"), 200);
  }
  assert.equal(await status("DELETE", "/switchers/orbitkid", "d"), 200);
  assert.ok(!await in_());
  assert.equal(await go("a", "alt"), 403);
  assert.equal(db.prepare("SELECT acting FROM session WHERE id = 'sa'").get()!.acting, null); // or adding them again would switch them back

  // one other account, with an upgrade. The site's own account doesn't count or need one, but it has two-step
  db.exec(`INSERT INTO switchers (account, person) VALUES ('d', 'a'), ('b', 'a'), ('d', 'c'), ('e', 'a'), ('e', 'c'); UPDATE "user" SET twoFactorEnabled = 1 WHERE id = 'e'; UPDATE "user" SET twoFactorEnabled = 0 WHERE id = 'd'`);
  assert.deepEqual([await status("PUT", "/switch/alt", "a"), await status("PUT", "/switch/mossy", "a"), await status("PUT", "/switch/alt", "c"), await status("PUT", "/switch/runthisthing", "a"), await status("PUT", "/switch/runthisthing", "c")], [200, 403, 403, 200, 403]);
  db.exec(`UPDATE "user" SET twoFactorEnabled = 1 WHERE id = 'c'; INSERT OR IGNORE INTO session (id, expiresAt, token, createdAt, updatedAt, userId) VALUES ('sc', 9e15, 'tc', 0, 0, 'c')`);
  assert.deepEqual([await status("PUT", "/switch/runthisthing", "c"), await go("c", "runthisthing"), (await me("c")).name], [200, 200, "runthisthing"]);

  // blocked people can't be added, the list has a limit, and a deleted account lets go of everyone
  db.exec("INSERT INTO blocks (person, blocked) VALUES ('b', 'd')");
  assert.equal(await status("POST", "/switchers", "d", { names: ["mossy"] }), 403);
  for (let i = 0; i < 11; i++) db.exec(`INSERT INTO people (id, name) VALUES ('p${i}', 'person${i}')`);
  assert.equal(await status("POST", "/switchers", "b", { names: Array.from({ length: 11 }, (_, i) => "person" + i) }), 403);
  assert.equal(await status("POST", "/switchers", "b", { names: Array.from({ length: 9 }, (_, i) => "person" + i) }), 201);
  assert.equal(await status("POST", "/switchers", "b", { names: ["person9"] }), 403);
  db.exec("DELETE FROM people WHERE id = 'e'");
  assert.equal((await me("c")).name, "newperson");

  // the invite shows up in the bell, and moderators see who's linked
  assert.deepEqual((await plain("GET", "/notifications", "p1")).data.map((n: any) => [n.kind, n.name]), [["switch", "mossy"]]);
  db.exec("INSERT INTO moderators (person) VALUES ('c'); INSERT INTO reports (person, kind, target, reason) VALUES ('b', 'person', 'd', 'Spam')");
  assert.deepEqual((await plain("GET", "/reports", "c")).data.map((r: any) => r.links), [["orbitkid"]]);
  server.close();
  close();
});

test("News is only you, who you follow, your teams and official posts", async () => {
  const { call, db, close } = await start();
  const post = async (who: string, text: string, more = {}) => (await call("POST", "/posts", who, { text, ...more })).status;
  const news = async (who = "") => (await call("GET", "/posts", who)).data.map((p: any) => p.text).sort().join();
  await call("POST", "/teams", "c", { name: "Rockets" });
  assert.deepEqual([await post("a", "a"), await post("b", "b"), await post("c", "team", { team: "Rockets" })], [201, 201, 201]);
  assert.deepEqual([await news(), await news("a"), await news("b"), await news("c")], ["", "a", "b", "team"]);
  await call("PUT", "/people/mossy/follow", "a", { level: 1 });
  db.exec("INSERT INTO team_members (team, person, role) VALUES (1, 'b', 'member')");
  assert.deepEqual([await news("a"), await news("b")], ["a,b", "b,team"]);

  // everything from a developer with two-step sign-in is official, and reaches everyone, even if they blocked who wrote it
  await post("a", "fake", { official: true });
  assert.equal(await news(), "");
  db.exec("DELETE FROM posts WHERE text = 'fake'; INSERT INTO devs VALUES ('b')");
  assert.equal(await post("b", "news"), 201);
  await call("PUT", "/people/mossy/block", "c", {});
  assert.deepEqual([await news(), await news("a"), await news("c")], ["news", "a,b,news", "news,team"]);
  const { id } = (await call("GET", "/posts")).data[0];
  assert.equal((await call("PATCH", "/posts/" + id, "a", { text: "no" })).status, 403);
  await call("PATCH", "/posts/" + id, "a", { hidden: true });
  assert.equal(await news("a"), "a,b");
  db.exec(`UPDATE "user" SET twoFactorEnabled = 0 WHERE id = 'b'`);
  await post("b", "x");
  assert.equal(await news(), "news");
  close();
});

test("following", async () => {
  const { call, db, close } = await start();
  const follow = async (who: string, name: string, level: unknown) => (await call("PUT", `/people/${name}/follow`, who, { level })).status;
  const look = async (name: string, who = "") => (await call("GET", "/people/" + name, who)).data;
  assert.deepEqual([await follow("", "mossy", 1), await follow("a", "mossy", 3), await follow("a", "nobody", 1), await follow("a", "orbitkid", 1), await follow("nameless", "mossy", 1)], [401, 400, 404, 400, 403]);

  await follow("a", "mossy", 1);
  assert.equal(await follow("a", "mossy", 2), 403); // they don't follow back yet
  await follow("b", "orbitkid", 1);
  await follow("c", "orbitkid", 1);
  const mine = await look("orbitkid", "a");
  assert.deepEqual(mine.lists, { following: ["mossy"], followers: ["mossy", "newperson"], friends: ["mossy"] });
  assert.deepEqual(mine.bonds, { mossy: { you: 1, them: 1 }, newperson: { you: 0, them: 1 } });
  assert.deepEqual((await look("mossy", "c")).bonds, { orbitkid: { you: 1, them: 0 } });

  // best friends, and only the two of them can tell
  await follow("a", "mossy", 2);
  await follow("b", "orbitkid", 2);
  assert.deepEqual([(await look("orbitkid", "a")).bonds.mossy, (await look("mossy", "c")).bonds], [{ you: 2, them: 2 }, { orbitkid: { you: 1, them: 0 } }]);
  await follow("a", "mossy", 1);
  assert.deepEqual((await look("orbitkid", "b")).bonds.orbitkid, { you: 1, them: 1 });
  await follow("a", "mossy", 2);
  await follow("b", "orbitkid", 2);
  await follow("a", "mossy", 0);
  assert.deepEqual([(await look("orbitkid", "b")).bonds.orbitkid, (await look("orbitkid")).lists.following], [{ you: 1, them: 0 }, []]);

  // News is only people you follow, no matter how much everyone else posts
  await follow("a", "mossy", 1);
  const old = (await call("POST", "/posts", "b", { text: "old" })).data.id;
  db.exec("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 301) INSERT INTO posts (author, text, created) SELECT 'c', i, CAST(unixepoch('subsec') * 1000 AS INTEGER) + 1000 + i FROM n");
  const feed = async (who: string) => (await call("GET", "/posts", who)).data.find((p: any) => p.id === old);
  assert.deepEqual([(await feed("a"))?.you, (await feed("b"))?.you, await feed("c")], [1, 0, undefined]);
  close();
});

test("blocking", async () => {
  const { call, close } = await start();
  const block = async (who: string, name: string, method = "PUT") => (await call(method, `/people/${name}/block`, who, {})).status;
  const follow = async (who: string, name: string) => (await call("PUT", `/people/${name}/follow`, who, { level: 1 })).status;
  const program = (await call("POST", "/", "a", { name: "x", files })).data.id;
  const post = (await call("POST", "/posts", "a", { text: "hi" })).data.id;
  const comment = (await call("POST", `/${program}/comments`, "c", { text: "mine" })).data.id;
  await follow("a", "mossy"); await follow("b", "orbitkid");
  await call("POST", `/${program}/developers`, "a", { names: ["mossy"] });

  assert.deepEqual([await block("", "mossy"), await block("a", "orbitkid"), await block("a", "nobody"), await block("nameless", "mossy")], [401, 400, 404, 403]);
  assert.deepEqual([await block("a", "mossy"), await block("a", "mossy")], [200, 200]);
  const theirs = await call("GET", "/people/orbitkid", "a");
  assert.deepEqual([theirs.data.lists.followers, (await call("GET", "/people/mossy", "a")).data.blocked, (await call("GET", "/people/orbitkid", "b")).data.blocked], [[], true, false]);
  assert.deepEqual((await call("GET", "/invites", "b")).data, []);

  // they can't get back in, and you can't either until you unblock
  assert.deepEqual([await follow("b", "orbitkid"), await follow("a", "mossy")], [403, 403]);
  assert.equal((await call("POST", `/${program}/developers`, "a", { names: ["mossy"] })).status, 403);
  assert.deepEqual([(await call("POST", `/${program}/comments`, "b", { text: "x" })).status, (await call("POST", `/posts/${post}/comments`, "b", { text: "x" })).status], [403, 403]);
  assert.equal((await call("POST", `/${program}/comments`, "b", { text: "x", parent: comment })).status, 403); // not even replying to someone else there
  assert.equal((await call("POST", `/${program}/comments`, "a", { text: "still here" })).status, 201);

  // and you don't see them
  const theirProgram = (await call("POST", "/", "b", { name: "y", files })).data.id;
  await call("POST", `/${theirProgram}/comments`, "b", { text: "on my own" });
  const reply = (await call("GET", `/${theirProgram}/comments`, "a")).data.find((c: any) => c.by === "mossy");
  await call("POST", "/posts", "b", { text: "from mossy" });
  await follow("c", "mossy");
  assert.deepEqual([reply.blocked, (await call("GET", `/${theirProgram}/comments`, "c")).data.find((c: any) => c.by === "mossy").blocked], [1, 0]);
  assert.deepEqual([(await call("GET", "/posts", "a")).data.some((p: any) => p.by === "mossy"), (await call("GET", "/posts", "c")).data.some((p: any) => p.by === "mossy")], [false, true]);

  await block("a", "mossy", "DELETE");
  assert.deepEqual([await follow("b", "orbitkid"), (await call("GET", "/people/mossy", "a")).data.blocked], [200, false]);
  close();
});

test("reporting programs and people", async () => {
  const { call, db, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "x", files })).data;
  const report = async (who: string, path: string, reason?: string) => (await call("POST", path, who, { reason, details: "it's bad" })).status;
  assert.deepEqual([await report("b", `/${id}/report`), await report("a", `/${id}/report`, "Spam"), await report("", `/${id}/report`, "Spam"), await report("b", "/nope/report", "Spam")], [400, 403, 403, 404]);
  assert.deepEqual([await report("b", `/${id}/report`, "Spam"), await report("b", `/${id}/report`, "Mean")], [200, 200]);
  assert.deepEqual([(await call("GET", "/" + id, "b")).data.reported, (await call("GET", "/" + id, "c")).data.reported], [true, false]);

  assert.deepEqual([await report("a", "/people/orbitkid/report", "Spam"), await report("a", "/people/nobody/report", "Spam"), await report("a", "/people/mossy/report", "Spam")], [403, 403, 200]);
  db.exec("UPDATE people SET name = 'mossy2' WHERE id = 'b'");
  assert.deepEqual([(await call("GET", "/people/mossy2", "a")).data.reported, (await call("GET", "/people/mossy2", "c")).data.reported], [true, false]);
  assert.deepEqual(db.prepare("SELECT kind, target, reason FROM reports ORDER BY id").all().map((r: any) => ({ ...r })), [
    { kind: "program", target: id, reason: "Mean" }, { kind: "person", target: "b", reason: "Spam" },
  ]);
  close();
});

test("moderators", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO moderators (person) VALUES ('c')");
  const program = (await call("POST", "/", "a", { name: "x", files })).data.id;
  const post = (await call("POST", "/posts", "a", { text: "rude post" })).data.id;
  const top = (await call("POST", `/${program}/comments`, "a", { text: "top" })).data.id;
  const reply = (await call("POST", `/${program}/comments`, "a", { text: "rude reply", parent: top })).data.id;
  await call("DELETE", `/${program}/comments/${top}`, "a");
  const report = (who: string, path: string, reason = "Spam") => call("POST", path, who, { reason, details: "look" });
  await report("b", `/${program}/comments/${reply}/report`);
  await report("c", `/${program}/comments/${reply}/report`, "Mean");
  await report("b", `/posts/${post}/report`);
  await report("b", "/people/orbitkid/report");
  await report("b", `/${program}/report`);

  const list = async (who = "c") => (await call("GET", "/reports", who));
  assert.deepEqual([(await list("")).status, (await list("b")).status, (await call("GET", "/me", "c")).data.moderator, (await call("GET", "/me", "b")).data.moderator], [403, 403, "newperson", null]);
  const all = (await list()).data;
  assert.deepEqual([all[0].kind, all[0].count, all[0].text, all[0].by], ["comment", 2, "rude reply", "orbitkid"]);
  assert.deepEqual(all.map((r: any) => r.kind).sort(), ["comment", "person", "post", "program"]);
  assert.deepEqual(all[0].said.map((s: any) => s.reason).sort(), ["Mean", "Spam"]);
  assert.equal(all[0].onProgram, program);

  const act = async (who: string, kind: string, target: unknown, remove: boolean | string) => (await call("POST", `/reports/${kind}/${target}`, who, { remove })).status;
  assert.deepEqual([await act("b", "comment", reply, true), await act("c", "nope", 1, true)], [403, 400]);
  assert.deepEqual([await act("c", "comment", reply, true), await act("c", "comment", reply, true)], [200, 409]);
  assert.equal((await call("GET", `/${program}/comments`)).data.length, 0); // the gap above it went too
  await act("c", "post", post, false);
  assert.equal((await call("GET", "/posts?by=orbitkid")).data.length, 1);
  await act("c", "person", "a", true);
  await act("c", "program", program, true);
  assert.deepEqual([(await list()).data.length, (await call("GET", "/" + program)).status], [0, 404]);
  assert.deepEqual(db.prepare("SELECT kind, outcome, closed_by FROM reports ORDER BY id").all().map((r: any) => Object.values(r).join(" ")),
    ["comment removed c", "comment removed c", "post kept c", "person removed c", "program removed c"]);

  // orbitkid gets told what went and why, but not about the post that was kept
  const told = (await call("GET", "/notifications", "a")).data.filter((n: any) => n.kind === "removed");
  assert.deepEqual(told.map((n: any) => [n.removedKind, n.text, n.new]).sort(), [["comment", "rude reply", 1], ["person", null, 1], ["program", "x", 1]]);
  assert.equal(told.find((n: any) => n.removedKind === "program").reason, "Spam");
  assert.equal((await call("GET", "/me", "a")).data.unread, 3);
  assert.equal((await call("GET", "/notifications", "b")).data.filter((n: any) => n.kind === "removed").length, 0);

  // under 13: the whole account goes, but never a moderator's
  db.exec(`INSERT OR REPLACE INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('b', '', 'b@x', 1, 0, 0), ('c', '', 'c@x', 1, 0, 0)`);
  await report("a", "/people/mossy/report", "Under 13");
  await report("a", "/people/newperson/report", "Under 13");
  db.exec("INSERT INTO people (id, name) VALUES ('n', 'mod-2'); INSERT INTO moderators (person) VALUES ('n')");
  assert.deepEqual([await act("c", "person", "b", "account"), await act("c", "person", "b", "account"), await act("c", "person", "c", "account"), await act("n", "person", "c", "account")], [200, 200, 403, 403]);
  assert.deepEqual([(await call("GET", "/people/mossy")).status, (await list()).data.map((r: any) => [r.name, r.votes])], [200, [["mossy", ["newperson"]]]]); // one isn't enough, and you don't see your own
  assert.deepEqual([(await call("GET", "/me", "c")).data.reports, (await call("GET", "/me", "n")).data.reports], [1, 2]);
  await call("POST", "/reports/person/b", "c", { remove: "account", yes: false });
  await act("n", "person", "b", "account");
  assert.equal((await call("GET", "/people/mossy")).status, 200);
  assert.deepEqual((await call("GET", "/notes/person/b", "n")).data.map((n: any) => n.by + " " + n.text), ["newperson Voted to delete the account", "newperson Took back a vote to delete the account", "mod-2 Voted to delete the account"]);
  assert.equal(await act("c", "person", "b", "account"), 200);
  assert.deepEqual(db.prepare('SELECT id FROM "user"').all().map((r: any) => r.id), ["c", "n"]);
  assert.deepEqual([(await call("GET", "/people/mossy")).status, (await call("GET", "/people/newperson")).status], [404, 200]);
  close();
});

test("reporting something again after a moderator dealt with it", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO moderators (person) VALUES ('c')");
  const { id } = (await call("POST", "/", "a", { name: "x", files })).data;
  const report = async (reason: string) => (await call("POST", `/${id}/report`, "b", { reason })).status, reported = async () => (await call("GET", "/" + id, "b")).data.reported;
  assert.deepEqual([await report("Spam"), await reported()], [200, true]);
  assert.equal((await call("POST", "/reports/program/" + id, "c", {})).status, 200);
  assert.equal(await reported(), false);
  assert.deepEqual([await report("Threats or violence"), await report("Threats or violence"), await reported()], [200, 200, true]);
  assert.deepEqual((await call("GET", "/reports", "c")).data.map((r: any) => [r.target, r.count, r.saved]), [[id, 1, 1]]);
  assert.deepEqual(db.prepare("SELECT reason, outcome FROM reports ORDER BY id").all().map((r: any) => Object.values(r)), [["Spam", "kept"], ["Threats or violence", null]]);
  // moderators kept it, so the same person can't hide it on their own now
  await call("POST", "/reports/program/" + id, "c", {});
  await report("Sexual content or a child in danger");
  assert.equal((await call("GET", "/" + id)).status, 200);
  close();
});

test("comments, posts and people come back once a moderator keeps them", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO moderators (person) VALUES ('c')");
  const program = (await call("POST", "/", "a", { name: "x", files })).data.id, post = (await call("POST", "/posts", "a", { text: "hi" })).data.id;
  const comment = (await call("POST", `/${program}/comments`, "a", { text: "hey" })).data.id;
  const reported = async () => [(await call("GET", `/${program}/comments`, "b")).data[0].reported, (await call("GET", "/people/orbitkid", "b")).data.reported, !(await call("GET", "/posts?by=orbitkid", "b")).data.length, !(await call("GET", "/people/orbitkid/comments", "b")).data.comments.length];
  const all: [string, string | number, string][] = [["comment", comment, `/${program}/comments/${comment}`], ["person", "a", "/people/orbitkid"], ["post", post, "/posts/" + post]];
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(await reported(), [0, false, false, false]);
    for (const [, , at] of all) assert.equal((await call("POST", at + "/report", "b", { reason: "Spam" })).status, 200);
    assert.deepEqual(await reported(), [1, true, true, true]);
    for (const [kind, target] of all) assert.equal((await call("POST", `/reports/${kind}/${target}`, "c", { remove: false })).status, 200);
  }
  assert.equal(db.prepare("SELECT count(*) AS n FROM reports WHERE outcome = 'kept'").get()!.n, 6);
  close();
});

test("programs with the same address", async () => {
  const { call, address, close } = await start();
  const make = async (name: string) => (await call("POST", "/", "a", { name, files })).data.id;
  const at = async (slug: string) => (await fetch(`http://127.0.0.1:${address().port}/at/orbitkid/${slug}`, { redirect: "manual" })).headers.get("location");
  const id = await make("My Game");
  assert.deepEqual([await at("my-game"), await at("nope")], ["/program/" + id, "/"]);
  await make("My Game!");
  assert.equal(await at("my-game"), "/profile/orbitkid");
  close();
});

test("requesting sites for programs", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO moderators (person) VALUES ('c')");
  const ask = async (who: string, url?: string) => (await call("POST", "/sites", who, { url })).status;
  assert.deepEqual([await ask("", "https://i.example.com/a.png"), await ask("a"), await ask("a", "data:,x"), await ask("a", "http://127.0.0.1/x"), await ask("a", "http://localhost/x")], [401, 400, 400, 400, 400]);
  assert.deepEqual([await ask("a", "https://i.example.com/a.png?me=1"), await ask("a", "https://i.example.com/b.png"), await ask("b", "http://I.example.com/c.png")], [200, 200, 200]);
  const [r, ...more] = (await call("GET", "/reports", "c")).data;
  assert.deepEqual([r.kind, r.target, r.count, r.gone, more.length], ["site", "i.example.com", 2, 0, 0]);
  assert.deepEqual(r.said.map((s: any) => s.details).sort(), ["http://i.example.com/c.png", "https://i.example.com/b.png"]);
  const allow = async (who: string, yes: unknown, host = "i.example.com") => (await call("POST", `/sites/${host}/vote`, who, { yes })).status;
  assert.deepEqual([await allow("a", true), await allow("c", 1), await allow("c", true, "x.com"), await allow("c", true)], [403, 400, 409, 200]);
  assert.deepEqual((await call("GET", "/reports", "c")).data[0].votes, ["newperson"]);
  assert.deepEqual([(await call("POST", "/reports/site/i.example.com", "c", { remove: false })).status, (await call("GET", "/reports", "c")).data.length], [200, 0]);
  for (let i = 0; i < 20; i++) await ask("a", `https://s${i}.example.com/`);
  assert.equal(await ask("a", "https://more.example.com/"), 429);
  // it can come up again after it's dealt with
  db.exec("UPDATE reports SET closed = 1");
  assert.deepEqual([await ask("a", "https://i.example.com/d.png"), (await call("GET", "/reports", "c")).data.map((r: any) => [r.target, r.count])], [200, [["i.example.com", 1]]]);
  close();
});

test("developers hear about suggestions", async () => {
  const { call, db, close } = await start();
  const notes = async (who: string) => (await call("GET", "/notifications", who)).data.filter((n: any) => n.kind === "suggest").map((n: any) => [n.name, n.program, n.comment, n.text]);
  const program = (await call("POST", "/", "a", { name: "x", files })).data.id;
  db.exec(`INSERT INTO developers (program, person) VALUES ('${program}', 'c')`);
  const fork = (await call("POST", `/${program}/fork`, "b", { files: { ...files, "new.js": "1" }, base: files })).data.id;
  await call("POST", `/${program}/comments`, "b", { text: "not the note" }); // so ids match between the tables
  const id = (await call("POST", `/${fork}/suggest`, "b", { note: "faster" })).data.id, note = ["mossy", program, id, "faster"];
  assert.deepEqual([await notes("a"), await notes("c"), await notes("b")], [[note], [note], []]);

  await call("POST", "/notifications/seen", "a", {});
  await call("POST", `/${fork}/suggest`, "b", { note: "even faster" }); // sending it again changes what it says, without telling you twice
  assert.deepEqual([(await call("GET", "/me", "a")).data.unread, (await notes("a"))[0][3]], [0, "even faster"]);
  db.exec(`UPDATE programs SET private = 1 WHERE id = '${program}'`);
  assert.equal((await notes("a")).length, 1);
  await call("PUT", "/people/mossy/block", "a", {});
  assert.deepEqual([(await notes("a")).length, (await notes("c")).length], [0, 1]);
  close();
});

test("notifications", async () => {
  const { call, db, close } = await start();
  const notes = async (who = "a") => (await call("GET", "/notifications", who)).data.map((n: any) => `${n.name} ${n.kind}${n.new ? " new" : ""}`);
  const unread = async (who = "a") => (await call("GET", "/me", who)).data.unread;
  const program = (await call("POST", "/", "a", { name: "x", files })).data.id;
  const post = (await call("POST", "/posts", "a", { text: "hi" })).data.id;
  assert.deepEqual([(await call("GET", "/notifications", "")).status, await notes(), await unread()], [401, [], 0]);

  await call("PUT", "/people/orbitkid/follow", "b", { level: 1 });
  await call("POST", `/${program}/fork`, "b", { name: "y", files });
  const top = (await call("POST", `/${program}/comments`, "b", { text: "nice" })).data.id;
  await call("POST", `/${program}/comments`, "a", { text: "thanks", parent: top });
  await call("POST", `/${program}/comments`, "c", { text: "me too", parent: top }); // you replied in it, so you hear about it
  await call("POST", `/posts/${post}/comments`, "c", { text: "hey" });
  await call("POST", `/${program}/comments`, "a", { text: "my own" });
  const mine = (await call("POST", "/", "b", { name: "z", files })).data.id;
  await call("POST", `/${mine}/developers`, "b", { names: ["orbitkid"] });
  db.exec("UPDATE follows SET created = 1; UPDATE programs SET created = 2 WHERE forked_from IS NOT NULL; UPDATE comments SET created = created - 100 + id * 10"); // so the order doesn't tie

  assert.deepEqual(await notes(), ["mossy invite new", "newperson comment new", "newperson reply new", "mossy comment new", "mossy fork new", "mossy follow new"]);
  assert.deepEqual([await unread(), await notes("b"), await unread("c")], [6, ["newperson reply new", "orbitkid reply new"], 0]);

  const turnOff = async (off: unknown, who = "a") => [(await call("PUT", "/me/notes", who, { off })).status, (await call("GET", "/me", who)).data.notesOff];
  const some = ["comment", "pop-fork"], kept = JSON.stringify(some);
  assert.deepEqual([await turnOff(some), await turnOff(["removed"]), await turnOff("fork"), await turnOff(["fork", "fork"]), await turnOff([], "")], [[200, kept], [400, kept], [400, kept], [400, kept], [401, undefined]]);
  assert.deepEqual([await notes(), await unread()], [["mossy invite new", "newperson reply new", "mossy fork new", "mossy follow new"], 4]); // popping up is up to the page
  assert.deepEqual([(await turnOff([]))[0], await unread()], [200, 6]);

  await call("POST", "/notifications/seen", "a", {});
  await call("PATCH", `/${program}/comments/${top}`, "a", { muted: true });
  await call("PATCH", `/posts/${post}`, "a", { muted: true });
  await call("POST", `/${program}/comments`, "b", { text: "muted", parent: top });
  await call("POST", `/posts/${post}/comments`, "b", { text: "muted too" });
  await call("PUT", "/people/newperson/block", "a", {});
  await call("POST", `/${program}/comments`, "b", { text: "again" });
  assert.deepEqual([await unread(), (await notes()).slice(0, 3)], [1, ["mossy comment new", "mossy invite", "mossy comment"]]);
  close();
});

test("search", async () => {
  const { call, close } = await start();
  for (const name of ["Rock Dodge", "rocket", "100% fun", "100 fun", "Pong"]) await call("POST", "/", "a", { name, files });
  const programs = async (q: string, sort = "recent") => (await call("GET", `/?sort=${sort}&q=${encodeURIComponent(q)}`)).data.programs.map((p: any) => p.name);
  assert.deepEqual([await programs("ROCK"), await programs("100%"), await programs("_"), (await programs("  ")).length], [["rocket", "Rock Dodge"], ["100% fun"], [], 5]);
  const long = "The Very Long Adventure of a Square Who Wanted to Be a Circle"; // D1 can't use LIKE for this many
  await call("POST", "/", "a", { name: long, files });
  assert.deepEqual([await programs(long.toUpperCase()), await programs("x".repeat(300))], [[long], []]);
  const people = async (q: string) => (await call("GET", `/people?q=${encodeURIComponent(q)}`)).data.map((p: any) => p.name);
  assert.deepEqual([await people("o"), await people("MOSSY"), await people(""), await people("%")], [["mossy", "orbitkid", "newperson"], ["mossy"], [], []]);
  // blocked people don't see each other when inviting
  await call("PUT", "/people/mossy/block", "a", {});
  const inviting = async (who: string) => (await call("GET", "/people?invite&q=o", who)).data.map((p: any) => p.name);
  assert.deepEqual([await inviting("a"), await inviting("b"), await inviting("c")], [["orbitkid", "newperson"], ["mossy", "newperson"], ["mossy", "orbitkid", "newperson"]]);
  // too long to be anything's name
  assert.deepEqual([await programs("o".repeat(101)), await people("o".repeat(101))], [[], []]);
  close();
});

test("teams", async () => {
  const { call, close } = await start();
  const team = async (who = "a") => (await call("GET", "/teams/Rockets", who)).data;
  const status = async (method: string, path: string, who: string, body = {}) => (await call(method, path, who, body)).status;
  assert.deepEqual([await status("POST", "/teams", "", { name: "Rockets" }), await status("POST", "/teams", "nameless", { name: "Rockets" }), await status("POST", "/teams", "a", { name: "mossy" }), await status("POST", "/teams", "a", { name: "x" })], [401, 403, 409, 400]);
  assert.deepEqual([await status("POST", "/teams", "a", { name: "Rockets", bio: "we fly" }), await status("POST", "/teams", "b", { name: "rockets" })], [201, 409]);

  // invites: only captains and up, and you join from your own invite
  assert.equal(await status("POST", "/teams/Rockets/invites", "b", { names: ["mossy"] }), 403);
  assert.deepEqual([await status("POST", "/teams/Rockets/invites", "a", { names: ["mossy"] }), await status("POST", "/teams/Rockets/invites", "a", { names: ["newperson"] })], [201, 201]);
  assert.deepEqual([(await team()).invites.map((p: any) => p.name).sort(), (await team("b")).invited, (await team("b")).invites], [["mossy", "newperson"], true, []]);
  assert.deepEqual((await call("GET", "/notifications", "b")).data.map((n: any) => [n.kind, n.name, n.team]), [["team", "orbitkid", "Rockets"]]);
  assert.deepEqual([await status("POST", "/teams/Rockets/join", "b"), await status("DELETE", "/teams/Rockets/invites/newperson", "c")], [200, 200]);
  assert.deepEqual([(await team()).members.map((m: any) => m.name + " " + m.role), (await team()).invites], [["orbitkid leader", "mossy member"], []]);
  assert.deepEqual((await call("GET", "/teams", "b")).data.teams.map((t: any) => [t.name, t.role, t.members]), [["Rockets", "member", 2]]);

  // captains
  assert.deepEqual([await status("PUT", "/teams/Rockets/members/mossy", "b", { role: "captain" }), await status("PUT", "/teams/Rockets/members/orbitkid", "a", { role: "member" })], [403, 404]);
  assert.equal(await status("PUT", "/teams/Rockets/members/mossy", "a", { role: "captain" }), 200);
  assert.deepEqual([await status("POST", "/teams/Rockets/invites", "b", { names: ["newperson"] }), await status("POST", "/teams/Rockets/join", "c")], [201, 200]);
  assert.deepEqual([await status("DELETE", "/teams/Rockets/members/orbitkid", "b"), await status("DELETE", "/teams/Rockets/members/newperson", "b")], [403, 200]);

  // programs: the owner adds them, the owner or the leader takes them off, and leaving takes yours off
  const mine = (await call("POST", "/", "b", { name: "Rocket game", files })).data.id;
  const theirs = (await call("POST", "/", "a", { name: "Map", files })).data.id;
  assert.deepEqual([await status("POST", "/teams/Rockets/programs", "b", { ids: [theirs] }), await status("POST", "/teams/Rockets/programs", "c", { ids: [mine] }), await status("POST", "/teams/Rockets/programs", "b", { ids: [mine] }), await status("POST", "/teams/Rockets/programs", "a", { ids: [theirs] })], [403, 403, 201, 201]);
  assert.deepEqual((await team("")).programs.map((p: any) => p.name).sort(), ["Map", "Rocket game"]);
  assert.deepEqual([await status("DELETE", `/teams/Rockets/programs/${theirs}`, "b"), await status("DELETE", `/teams/Rockets/programs/${theirs}`, "a")], [403, 200]);
  assert.deepEqual([await status("DELETE", "/teams/Rockets/members/orbitkid", "a"), await status("DELETE", "/teams/Rockets/members/mossy", "b")], [403, 200]);
  assert.deepEqual([(await team()).programs, (await team()).members.length], [[], 1]);

  // blocked people can't be invited, blocking takes back an invite, and deleting the team is the leader's
  assert.equal(await status("POST", "/teams/Rockets/invites", "a", { names: ["mossy"] }), 201);
  await call("PUT", "/people/mossy/block", "a", {});
  assert.deepEqual([(await team()).invites, await status("POST", "/teams/Rockets/join", "b")], [[], 403]);
  assert.equal(await status("POST", "/teams/Rockets/invites", "a", { names: ["mossy"] }), 403);
  assert.deepEqual([await status("PATCH", "/teams/Rockets", "a", { bio: "new" }), (await team()).bio], [200, "new"]);
  assert.deepEqual([await status("DELETE", "/teams/Rockets", "b"), await status("DELETE", "/teams/Rockets", "a"), (await call("GET", "/teams/Rockets", "a")).status], [403, 200, 404]);

  // people and teams can't have the same name
  await status("POST", "/teams", "a", { name: "Rockets" });
  assert.deepEqual([await status("PUT", "/me", "d", { name: "rockets" }), await status("PUT", "/me", "d", { name: "rocket" })], [409, 200]);
  close();
});

test("team pictures, and being on more than one team", async () => {
  const { call, db, close } = await start();
  const make = async (who: string, name: string) => { const { id } = (await call("POST", "/", who, { name, files })).data; db.prepare("UPDATE programs SET thumb = 1 WHERE id = ?").run(id); return id; };
  const [mine, theirs, other] = [await make("a", "Mine"), await make("b", "Theirs"), await make("c", "Other")];
  for (const name of ["Rockets", "Comets"]) assert.equal((await call("POST", "/teams", "a", { name })).status, 201);
  await call("POST", "/teams", "b", { name: "Moss" });
  for (const [team, who, name] of [["Rockets", "a", "mossy"], ["Moss", "b", "orbitkid"]]) await call("POST", `/teams/${team}/invites`, who, { names: [name] });
  await call("POST", "/teams/Rockets/join", "b");
  await call("POST", "/teams/Moss/join", "a");
  const names = async (who: string) => (await call("GET", "/teams", who)).data.teams.map((t: any) => t.name).sort();
  assert.deepEqual([await names("a"), await names("b")], [["Comets", "Moss", "Rockets"], ["Moss", "Rockets"]]);

  const set = async (body: object, who = "a") => (await call("PATCH", "/teams/Rockets", who, { bio: "", ...body })).status;
  const see = async () => { const t = (await call("GET", "/teams/Rockets")).data; return [t.img, t.banner].map(i => i && i.split("/")[3]); };
  await call("POST", "/teams/Rockets/programs", "b", { ids: [theirs] });
  assert.deepEqual([await set({ picture: mine }), await see()], [200, [null, null]]); // even the leader's own has to be on the team
  await call("POST", "/teams/Rockets/programs", "a", { ids: [mine] });
  const post = async (program: string, team?: string) => { db.exec("UPDATE posts SET created = 0"); return call("POST", "/posts", "a", { text: "hi", program, team }); };
  assert.deepEqual([(await post(theirs, "Rockets")).status, (await post(other, "Rockets")).status, (await post(theirs)).status, (await post(mine)).status, (await post(mine, "Comets")).status], [201, 403, 403, 201, 403]);
  const { id } = (await post(mine, "Rockets")).data, change = async (program: string) => (await call("PATCH", "/posts/" + id, "a", { text: "hi", program })).status;
  assert.deepEqual([await change(theirs), await change(other)], [200, 403]);
  assert.deepEqual([await set({ picture: mine, banner: theirs }, "b"), await set({ picture: mine, banner: theirs }), await see()], [403, 200, [mine, theirs]]);
  assert.match((await call("GET", "/teams", "b")).data.teams.find((t: any) => t.name === "Rockets").img, new RegExp(mine));
  assert.deepEqual([await set({}), await see()], [200, [mine, theirs]]); // only the bio
  assert.deepEqual([await set({ picture: other }), await see()], [200, [null, theirs]]); // not on the team
  await call("DELETE", "/teams/Rockets/members/mossy", "b"); // takes the program off, and the banner with it
  assert.deepEqual([await see(), await set({ banner: theirs }), await see()], [[null, null], 200, [null, null]]);
  await set({ picture: mine });
  db.exec("UPDATE people SET paid = 8640000000000000 WHERE id = 'a'");
  assert.deepEqual([(await call("PATCH", "/" + mine, "a", { private: true })).status, await see()], [200, [null, null]]);
  close();
});

test("open and private teams", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO people (id, name) VALUES ('d', 'visitor')");
  const status = async (method: string, path: string, who: string, body = {}) => (await call(method, "/teams" + path, who, body)).status;
  const team = async (who = "a", name = "Rockets") => (await call("GET", "/teams/" + name, who)).data;
  const names = (list: any[]) => list.map(p => p.name).sort(), kinds = async (who: string) => (await call("GET", "/notifications", who)).data.map((n: any) => [n.kind, n.name, n.team]);
  await status("POST", "", "a", { name: "Rockets" });
  await status("POST", "", "a", { name: "Comets", open: true });
  assert.deepEqual([(await team()).open, (await team("a", "Comets")).open], [0, 1]);

  // open: straight in. Private: you ask, and only the leader and captains see it or answer
  assert.deepEqual([await status("POST", "/Comets/join", ""), await status("POST", "/Comets/join", "nameless"), await status("POST", "/Comets/join", "b"), (await team("b", "Comets")).role], [401, 403, 200, "member"]);
  for (const who of ["b", "c", "d"]) assert.deepEqual((await call("POST", "/teams/Rockets/join", who)).data, { joined: false });
  assert.deepEqual([names((await team()).requests), (await team("b")).requests, (await team("b")).asked, (await team("b")).role], [["mossy", "newperson", "visitor"], [], true, ""]);
  assert.deepEqual((await kinds("a")).sort(), [["team-ask", "mossy", "Rockets"], ["team-ask", "newperson", "Rockets"], ["team-ask", "visitor", "Rockets"]]);
  assert.deepEqual([await status("POST", "/Rockets/requests/mossy", "b"), await status("DELETE", "/Rockets/requests/mossy", "c"), await status("POST", "/Rockets/requests/mossy", "a"), await status("POST", "/Rockets/requests/mossy", "a")], [403, 403, 200, 404]);
  assert.deepEqual([await kinds("b"), (await team("b")).role, (await team("b")).requests], [[["team-in", "orbitkid", "Rockets"]], "member", []]); // members don't see who's asking
  assert.deepEqual([await status("POST", "/Rockets/requests/newperson", "b"), await status("PUT", "/Rockets/members/mossy", "a", { role: "captain" }), await status("DELETE", "/Rockets/requests/newperson", "b"), await status("DELETE", "/Rockets/requests/visitor", "d")], [403, 200, 200, 200]);
  assert.deepEqual((await team()).requests, []);

  // inviting someone who asked lets them in, and it's all of them or none
  await status("POST", "/Rockets/join", "c");
  assert.deepEqual([await status("POST", "/Rockets/invites", "b", { names: ["newperson", "nobody"] }), (await team()).invites, await status("POST", "/Rockets/invites", "b", { names: ["newperson", "Visitor"] })], [404, [], 201]);
  assert.deepEqual([names((await team()).members), names((await team()).invites), (await team()).requests], [["mossy", "newperson", "orbitkid"], ["visitor"], []]);

  // blocking the leader takes back what you asked, and neither kind lets you in after
  await status("DELETE", "/Rockets/invites/visitor", "d");
  await status("POST", "/Rockets/join", "d");
  await call("PUT", "/people/visitor/block", "a", {});
  assert.deepEqual([(await team()).requests, await status("POST", "/Rockets/join", "d"), await status("POST", "/Comets/join", "d")], [[], 403, 403]);

  // only the leader changes it
  assert.deepEqual([await status("PATCH", "/Rockets", "b", { bio: "", open: true }), await status("PATCH", "/Rockets", "a", { bio: "", open: true }), (await team()).open, await status("PATCH", "/Rockets", "a", { bio: "" }), (await team()).open], [403, 200, 1, 200, 1]);

  // pins are your own, and profiles list your teams
  assert.deepEqual([await status("PUT", "/Comets/pin", "b"), await status("PUT", "/Comets/pin", "d")], [200, 403]);
  const on = async (who: string) => (await call("GET", "/people/" + who)).data.teams.map((t: any) => [t.name, t.role, t.pinned, t.members, t.programs]).sort();
  assert.deepEqual([await on("mossy"), await on("orbitkid")], [[["Comets", "member", 1, 2, 0], ["Rockets", "captain", 0, 3, 0]], [["Comets", "leader", 0, 2, 0], ["Rockets", "leader", 0, 3, 0]]]);
  assert.deepEqual([await status("DELETE", "/Comets/pin", "b"), (await on("mossy"))[0][2]], [200, 0]);
  close();
});

test("team posts", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO people (id, name) VALUES ('d', 'visitor')");
  await call("POST", "/teams", "a", { name: "Rockets" });
  db.exec("INSERT INTO team_members (team, person, role) VALUES (1, 'b', 'captain'), (1, 'c', 'member')");
  const post = (who: string, team?: unknown) => call("POST", "/posts", who, { text: "launch day", team });
  const all = [await post("a", "Rockets"), await post("b", "Rockets"), await post("c", "Rockets"), await post("d", "Rockets"), await post("a", "nope"), await post("a", null), await post("", "Rockets")];
  assert.deepEqual(all.map(r => r.status), [201, 201, 403, 403, 403, 403, 401]);
  const [first, id] = [all[0]!.data.id, all[1]!.data.id], plain = (await post("b")).data.id;
  const list = async (who: string, query = "") => (await call("GET", "/posts" + query, who)).data as any[];
  const see = async (who: string, at = id) => { const p = (await list(who)).find(p => p.id === at); return p && [p.by, p.team]; };
  assert.deepEqual([await see("c"), await see("d"), await see("c", plain), await see("b", plain)], [["mossy", "Rockets"], undefined, undefined, ["mossy", null]]);
  assert.deepEqual([(await list("d", "?team=rockets")).map(p => p.id).sort(), await list("", "?team=nope")], [[first, id], []]);

  // other people's posts never push it out
  db.exec("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 301) INSERT INTO posts (author, text, created) SELECT 'd', i, CAST(unixepoch('subsec') * 1000 AS INTEGER) + 1000 + i FROM n");
  assert.deepEqual([!!await see("c"), !!await see("d"), (await list("d", "?team=Rockets")).length], [true, false, 2]);
  db.exec("DELETE FROM posts WHERE author = 'd'");

  // blocking, editing, votes, muting and comments go by who wrote it
  await call("PUT", "/people/mossy/block", "c", {});
  assert.deepEqual([await see("c"), (await list("c", "?team=Rockets")).map(p => p.id)], [undefined, [first]]);
  const change = async (who: string, body: object) => (await call("PATCH", "/posts/" + id, who, body)).status;
  assert.deepEqual([await change("a", { text: "x" }), await change("b", { text: "new" }), await change("b", { vote: 1 }), await change("a", { vote: 1 }), await change("d", { muted: true })], [403, 200, 403, 200, 200]);
  assert.deepEqual([(await call("POST", `/posts/${id}/comments`, "d", { text: "nice" })).status, (await call("DELETE", "/posts/" + id, "a")).status], [201, 403]);

  // moderators remove it, and suspending who wrote it stops more
  db.exec("INSERT INTO moderators (person) VALUES ('d')");
  assert.equal((await call("POST", `/posts/${id}/report`, "a", { reason: "Spam" })).status, 200);
  assert.equal((await call("POST", "/reports/post/" + id, "d", { remove: true, suspend: 7 })).status, 200);
  assert.deepEqual([await see("a"), (await post("b", "Rockets")).status], [undefined, 403]);

  // without the team it's a normal post
  await call("DELETE", "/teams/Rockets", "a");
  assert.deepEqual(await see("a", first), ["orbitkid", null]);
  assert.equal((await call("DELETE", "/posts/" + first, "a")).status, 200);
  close();
});

test("teams and suggestions can be reported and removed", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO moderators (person) VALUES ('c')");
  const program = (await call("POST", "/", "a", { name: "x", files })).data;
  const fork = (await call("POST", `/${program.id}/fork`, "b", {})).data.id;
  await call("PUT", `/${fork}/files`, "b", { base: (await call("GET", "/" + fork, "b")).data.updated, files: { "index.html": "bad" } });
  const n = (await call("POST", `/${fork}/suggest`, "b", { note: "rude note" })).data.id, at = `/${program.id}/suggestions/${n}`;
  await call("POST", "/teams", "b", { name: "rude-team", bio: "rude bio" });
  const report = async (who: string, path: string) => (await call("POST", path + "/report", who, { reason: "Spam" })).status;
  assert.deepEqual([await report("b", at), await report("a", at), await report("b", "/teams/rude-team"), await report("a", "/teams/rude-team"), await report("a", "/teams/nope")], [403, 200, 403, 200, 403]);
  assert.deepEqual([(await call("GET", at, "a")).data.reported, (await call("GET", at, "c")).data.reported, (await call("GET", "/teams/rude-team", "a")).data.reported, (await call("GET", "/teams/rude-team")).data.reported], [true, false, true, false]);
  const all = (await call("GET", "/reports", "c")).data;
  assert.deepEqual(all.map((r: any) => [r.kind, r.text, r.by, r.gone]).sort(), [["suggestion", "rude note", "mossy", 0], ["team", "rude bio", "mossy", 0]]);
  assert.deepEqual([(await call("GET", "/me", "c")).data.reports, (await call("GET", "/me", "a")).data.reports], [2, 0]);
  for (const r of all) assert.equal((await call("POST", `/reports/${r.kind}/${r.target}`, "c", { remove: true })).status, 200);
  assert.deepEqual([(await call("GET", at)).status, (await call("GET", "/teams/rude-team")).status, (await call("GET", "/" + fork)).status], [404, 404, 200]);
  assert.deepEqual((await call("GET", "/notifications", "b")).data.filter((n: any) => n.kind === "removed").map((n: any) => [n.removedKind, n.text]).sort(), [["suggestion", "rude note"], ["team", "rude-team"]]);

  // only from the program it's on
  const other = (await call("POST", "/", "a", { name: "y", files })).data.id;
  const again = (await call("POST", `/${fork}/suggest`, "b", { note: "another" })).data.id;
  assert.deepEqual([await report("a", `/${other}/suggestions/${again}`), await report("a", `/${program.id}/suggestions/${again}`)], [404, 200]);
  close();
});

test("suspending people and resetting names", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO moderators (person) VALUES ('c')");
  const post = async (who: string, text = "hi") => await call("POST", "/posts", who, { text });
  const id = (await post("a", "rude")).data.id, act = (kind: string, target: unknown, body: object) => call("POST", `/reports/${kind}/${target}`, "c", body);
  await call("POST", `/posts/${id}/report`, "b", { reason: "Spam" });
  assert.equal((await act("post", id, { suspend: 5 })).status, 400);
  assert.equal((await act("post", id, { remove: true, suspend: 7 })).status, 200);
  const no = await post("a");
  assert.equal(no.status, 403);
  assert.match(no.data.error, /suspended until \w+ \d+, \d{4}/);
  assert.deepEqual([(await call("GET", "/posts", "a")).status, (await post("b")).status], [200, 201]);
  assert.equal((await call("POST", "/people/mossy/report", "a", { reason: "Spam" })).status, 200); // still lets them ask for help
  assert.deepEqual((await call("GET", "/notifications", "a")).data.map((n: any) => n.removedKind).sort(), ["post", "suspended"]);
  assert.deepEqual([(await call("GET", "/suspensions", "b")).status, (await call("GET", "/suspensions", "c")).data.map((s: any) => [s.name, s.by])], [403, [["orbitkid", "newperson"]]]);
  db.exec("UPDATE suspensions SET until = 1");
  assert.equal((await post("a")).status, 201); // it ran out

  db.exec("INSERT INTO people (id, name) VALUES ('n', 'mod-2'); INSERT INTO moderators (person) VALUES ('n')");
  const lift = async (who: string, id: string, yes = true, action = "lift") => (await call("POST", "/suspensions/" + id, who, { action, yes })).status;
  await act("person", "b", { suspend: 0 });
  assert.deepEqual([(await post("b")).data.error, await lift("b", "b")].map(String).map(s => s.replace(/until .*/, "until")), ["Your account is suspended until", "403"]);
  const left = () => { const s = db.prepare("SELECT until FROM suspensions WHERE person = 'b'").get() as any; return s && (s.until === null ? "forever" : Math.round((s.until - Date.now()) / 86400000)); };
  assert.equal(left(), 30); // the first vote for until lifted gives 30 days
  assert.deepEqual((await call("GET", "/suspensions", "n")).data.find((s: any) => s.id === "b").forever, ["newperson"]);
  assert.equal(await lift("n", "b"), 200);
  assert.equal(left(), 30); // it isn't theirs, so that's only a vote
  assert.equal(await lift("n", "b", false), 200);
  assert.deepEqual([await lift("n", "b", true, "forever"), left(), (await post("b")).data.error], [200, "forever", "Your account is suspended."]);
  assert.deepEqual([await lift("n", "b", true, "forever"), await lift("c", "b"), left()], [409, 200, "forever"]);
  // a shorter one can't be used to get around that
  const reopen = () => db.exec("UPDATE reports SET closed = NULL WHERE target = 'b'");
  reopen();
  assert.deepEqual([(await act("person", "b", { suspend: 1 })).status, left()], [200, "forever"]);
  assert.deepEqual([await lift("n", "b"), (await post("b")).status], [200, 201]);
  // one you gave yourself is yours to end
  reopen();
  await act("person", "b", { suspend: 7 });
  assert.deepEqual([left(), await lift("c", "b"), left()], [7, 200, undefined]);

  // never a moderator
  await call("POST", "/people/newperson/report", "a", { reason: "Spam" });
  assert.equal((await call("POST", "/reports/person/c", "n", { suspend: 0 })).status, 403);
  assert.equal(db.prepare("SELECT count(*) AS n FROM reports WHERE target = 'c' AND closed IS NULL").get()!.n, 1); // and it stays open
  assert.equal((await post("c")).status, 201);

  await call("POST", "/people/orbitkid/report", "b", { reason: "The name or bio isn't appropriate" });
  assert.equal((await act("person", "a", { remove: "name" })).status, 200);
  assert.match((await call("GET", "/me", "a")).data.name, /^user-[0-9a-f]{8}$/);
  assert.deepEqual((await call("GET", "/notifications", "a")).data.find((n: any) => n.removedKind === "name").text, "orbitkid");

  // a name that looks like something they can still do doesn't get around it
  for (const name of ["block", "report", "seen", "agree"]) await call("POST", "/teams", "b", { name });
  db.exec("INSERT INTO suspensions (person, until, created) VALUES ('b', NULL, 0)");
  for (const name of ["block", "report", "seen", "agree"]) assert.equal((await call("PATCH", "/teams/" + name, "b", { bio: "hi" })).status, 403);
  assert.equal((await call("PUT", "/teams/block/members/report", "b", { role: "captain" })).status, 403);
  const still = async (method: string, path: string) => (await call(method, path, "b", { reason: "Spam" })).status;
  assert.deepEqual([await still("PUT", "/people/newperson/block"), await still("POST", "/notifications/seen"), await still("POST", "/people/newperson/report"), await still("POST", "/teams/block/report")], [200, 200, 200, 403]); // it's their own team
  close();
});

test("nicknames, and changing your username by email", async () => {
  const { call, db, mail, close } = await start();
  db.exec(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('a', '', 'a@x', 1, 0, 0), ('b', '', 'b@x', 1, 0, 0), ('d', '', 'd@x', 1, 0, 0)`);
  const nick = async (nick: string) => (await call("PUT", "/me", "a", { name: "ignored", nick })).status;
  for (const good of ["Orbit Kid", "キッド", "👨‍💻", "  mossy ", ""]) assert.equal(await nick(good), 200, good);
  for (const bad of ["x".repeat(31), "\u200b", "\u3164", "a\u202eb", "Z\u0300\u0300\u0300\u0300", "Moderator"]) assert.equal(await nick(bad), 400, JSON.stringify(bad));
  // only the site's own account can have its name
  assert.equal(await nick("RunThisThing"), 400);
  db.exec("UPDATE people SET name = 'runthisthing' WHERE id = 'a'");
  assert.equal(await nick("RunThisThing"), 200);
  assert.equal(await nick("Moderator"), 400);
  db.exec("UPDATE people SET name = 'orbitkid' WHERE id = 'a'");
  await nick("  Orbit   Kid ");
  const { data } = await call("GET", "/me", "a");
  assert.deepEqual([data.name, data.nick, (await call("GET", "/people?q=bit%20k")).data[0].name], ["orbitkid", "Orbit Kid", "orbitkid"]);
  // both show up on an invite
  const { id } = (await call("POST", "/", "b", { name: "Space Dodge", files })).data;
  await call("POST", `/${id}/developers`, "b", { names: ["orbitkid"] });
  assert.deepEqual((await call("GET", `/${id}/developers`, "b")).data.invited, [{ name: "orbitkid", nick: "Orbit Kid", img: null }]);
  assert.deepEqual([(await call("PUT", "/me", "d", { name: "-no" })).status, (await call("PUT", "/me", "d", { name: "MOSSY" })).status, (await call("PUT", "/me", "d", { name: "dee" })).status], [400, 409, 200]);

  const ask = async (who: string, name: unknown) => (await call("POST", "/username", who, { name })).status, confirm = (token?: string) => call("POST", "/username/confirm", "", { token });
  assert.deepEqual([await ask("", "new-name"), await ask("a", "-x"), await ask("a", "admin"), await ask("a", "Moderators"), await ask("a", "Mossy"), await ask("a", "orbitkid")], [401, 400, 400, 400, 409, 400]);
  assert.deepEqual([await ask("a", "kid-2"), (await call("GET", "/me", "a")).data.name, mail[0]!.to], [200, "orbitkid", "a@x"]);
  assert.deepEqual([(await confirm()).status, (await confirm("nope")).status], [403, 403]);
  assert.deepEqual((await confirm(mail[0]!.token)).data, { name: "kid-2" });
  assert.deepEqual([(await confirm(mail[0]!.token)).status, (await call("GET", "/people/orbitkid")).status, (await call("GET", "/people/KID-2")).status], [403, 404, 200]); // links work once

  // someone else got it first
  assert.deepEqual([await ask("a", "orbitkid"), await ask("b", "orbitkid")], [200, 200]);
  assert.deepEqual([(await confirm(mail[1]!.token)).status, (await confirm(mail[2]!.token)).status], [200, 409]);
  assert.deepEqual([await ask("b", "one"), await ask("b", "two"), await ask("b", "three")], [200, 200, 429]);

  // a moderator changing it, a suspension, or an hour going by stops old links
  db.exec("INSERT INTO moderators (person) VALUES ('c'); INSERT INTO suspensions (person, until, created) VALUES ('b', NULL, 0)");
  assert.equal((await confirm(mail[3]!.token)).status, 403);
  await ask("d", "rude");
  await call("POST", "/people/dee/report", "a", { reason: "Spam" });
  await call("POST", "/reports/person/d", "c", { remove: "name" });
  assert.equal((await confirm(mail.at(-1)!.token)).status, 403);
  await ask("a", "late");
  db.exec("UPDATE verification SET expiresAt = '2020-01-01T00:00:00.000Z'");
  assert.equal((await confirm(mail.at(-1)!.token)).status, 403);

  // a team's name is taken too, even if they made it after you asked
  db.exec("DELETE FROM verification");
  await call("POST", "/teams", "c", { name: "Rockets" });
  assert.deepEqual([await ask("a", "rockets"), await ask("a", "comets")], [409, 200]);
  await call("POST", "/teams", "c", { name: "Comets" });
  assert.equal((await confirm(mail.at(-1)!.token)).status, 403);
  close();
});

test("asking for an unused username", async () => {
  const { call, db, mail, close } = await start();
  const day = 86400000, d1 = fakeD1(db), name = (id: string) => db.prepare("SELECT name FROM people WHERE id = ?").get(id)!.name;
  db.exec(`INSERT INTO people (id, name) VALUES ('m', 'mod-1'), ('n', 'mod-2'), ('o', 'mod-3'); INSERT INTO moderators (person) VALUES ('m'), ('n'), ('o');
    INSERT OR REPLACE INTO "user" (id, name, email, emailVerified, createdAt, updatedAt, active) VALUES ('a', '', 'a@x', 1, 0, 0, 5), ('b', '', 'b@x', 1, 0, 0, 5), ('m', '', 'm@x', 1, 0, 0, 5), ('o', '', 'o@x', 1, 0, 0, 5)`);
  const ask = async (who: string, name: string, why = "please") => (await call("POST", "/usernames", who, { name, why })).status;
  const vote = async (who: string, id: number, yes: unknown) => (await call("POST", `/usernames/${id}/vote`, who, { yes })).status;
  const list = async (who: string) => (await call("GET", "/usernames", who)).data;
  const told = async (who: string) => (await call("GET", "/notifications", who)).data.map((n: any) => n.removedKind);
  assert.deepEqual([await ask("", "mossy"), await ask("a", "nobody"), await ask("a", "orbitkid"), await ask("a", "mossy", " "), await ask("nameless", "mossy")], [401, 404, 400, 400, 403]);
  assert.deepEqual([await ask("a", "MOSSY"), await ask("a", "newperson"), (await call("GET", "/usernames/mine", "a")).data.name], [201, 409, "mossy"]);

  // one yes isn't enough, voting twice doesn't count twice, and you can change your mind
  assert.deepEqual([(await call("GET", "/usernames", "a")).status, (await list("m")).length, (await call("GET", "/me", "m")).data.reports], [403, 1, 1]);
  assert.deepEqual([await vote("a", 1, true), await vote("m", 1, "yes"), await vote("m", 1, true), await vote("m", 1, true), await vote("n", 1, false)], [403, 400, 200, 200, 200]);
  assert.deepEqual([(await list("m"))[0].ready, (await list("m"))[0].votes.length, (await call("GET", "/me", "m")).data.reports, mail.length], [null, 2, 0, 0]);
  db.exec("DELETE FROM moderators WHERE person = 'm'");
  await vote("n", 1, true);
  assert.equal((await list("n"))[0].ready, null); // m isn't a moderator anymore
  db.exec("INSERT INTO moderators (person) VALUES ('m')");
  await vote("o", 1, true);
  assert.ok((await list("n"))[0].ready > Date.now() + 29 * day);
  assert.deepEqual([mail.map(m => m.to), await vote("n", 1, false)], [["b@x"], 403]);

  // nothing for 30 days, then it changes hands
  await giveUsernames(d1, Date.now() + 29 * day);
  assert.equal(name("a"), "orbitkid");
  await giveUsernames(d1, Date.now() + 31 * day);
  assert.equal(name("a"), "mossy");
  assert.match(String(name("b")), /^user-[0-9a-f]{8}$/);
  assert.deepEqual([await told("a"), await told("b"), (await list("m")).length], [["got-name"], ["lost-name"], 0]);

  // the owner coming back keeps it, even on the same day
  db.exec(`UPDATE "user" SET active = ${Date.now() - 5000} WHERE id = 'a'`);
  assert.equal(await ask("b", "mossy"), 201);
  await vote("m", 2, true); await vote("n", 2, true);
  await new Promise(r => setTimeout(r, 2));
  await call("GET", "/me", "a");
  await giveUsernames(d1, Date.now() + 31 * day);
  assert.deepEqual([name("a"), (await told("b"))[0]], ["mossy", "no-name"]);

  // two noes, and no mail means no approval
  await ask("b", "mossy"); await vote("m", 3, false); await vote("n", 3, false);
  assert.deepEqual([(await call("GET", "/usernames/mine", "b")).data, (await told("b")).length], [{}, 3]);
  db.exec(`UPDATE "user" SET email = 'broken@x' WHERE id = 'a'`);
  await ask("b", "mossy"); await vote("m", 4, true);
  assert.deepEqual([await vote("n", 4, true).catch(() => 500), (await list("o"))[0].ready, (await list("o"))[0].votes.length], [500, null, 1]);
  assert.equal((await call("DELETE", "/usernames/mine", "b")).status, 200);
  assert.equal(await ask("b", "mossy"), 429);

  // moderators stay out of ones they're part of, and can't read what's said about them
  await ask("a", "mod-1");
  assert.deepEqual([(await list("m")).length, await vote("m", 5, false)], [0, 403]);
  const say = async (who: string, at: string, text = "hmm") => (await call("POST", "/notes/" + at, who, { text })).status, read = async (who: string, at: string) => (await call("GET", "/notes/" + at, who));
  assert.deepEqual([await say("n", "username/5"), await say("n", "username/5", " "), await say("m", "username/5"), await say("a", "username/5"), await say("n", "username/99")], [201, 400, 403, 403, 403]);
  assert.deepEqual([(await read("o", "username/5")).data.map((n: any) => n.by + " " + n.text), (await read("m", "username/5")).status, (await read("a", "username/5")).status], [["mod-2 hmm"], 403, 403]);
  await call("POST", "/people/mod-1/report", "b", { reason: "Spam" });
  assert.deepEqual([await say("n", "person/m"), await say("m", "person/m"), (await call("GET", "/reports", "n")).data[0].notes], [201, 403, 1]);
  close();
});

test("urgent reports save a copy and email moderators, and old things get cleaned up", async () => {
  const { call, db, close } = await start();
  db.exec(`INSERT INTO moderators (person) VALUES ('c');
    INSERT OR REPLACE INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('a', '', 'a@x', 1, 0, 0), ('c', '', 'c@x', 1, 0, 0);
    INSERT INTO session (id, expiresAt, token, createdAt, updatedAt, ipAddress, userAgent, userId) VALUES ('old', '2020-01-01T00:00:00.000Z', 't1', 0, 0, '1.1.1.1', 'x', 'a'), ('new', '2099-01-01T00:00:00.000Z', 't2', 0, 0, '2.2.2.2', 'x', 'a')`);
  const make = async (text: string) => (await call("POST", "/posts", "a", { text })).data.id;
  const copies = () => db.prepare("SELECT target, name, email, content, reason, sign_ins FROM evidence ORDER BY id").all() as any[];
  const report = async (id: number, reason: string, who = "b") => (await call("POST", `/posts/${id}/report`, who, { reason })).status;

  const bad = await make("a threat"), fine = await make("fine"), spam = await make("spam");
  for (const who of ["b", "c"]) await report(bad, "Threats or violence", who);
  await report(fine, "Sexual content or a child in danger");
  await report(spam, "Spam");
  assert.deepEqual(copies().map(c => [c.content, c.name, c.email, c.reason]), [["a threat", "orbitkid", "a@x", "Threats or violence"], ["fine", "orbitkid", "a@x", "Sexual content or a child in danger"]]);
  assert.deepEqual(JSON.parse(copies()[0].sign_ins).map((s: any) => s.ip).sort(), ["1.1.1.1", "2.2.2.2"]);

  // urgent ones come first, and deleting it doesn't hide who it was
  await call("DELETE", "/posts/" + bad, "a");
  const [first] = (await call("GET", "/reports", "c")).data;
  assert.deepEqual([first.target, first.gone, first.saved, first.by], [String(bad), 1, 1, "orbitkid"]);

  const mail: string[] = [], d1 = fakeD1(db), send = async (to: string, email: { subject: string }) => { mail.push(`${to} ${email.subject}`); };
  const now = Date.now();
  await alertModerators(d1, "", async () => { throw new Error(); }, now);
  await alertModerators(d1, "", send, now);
  await report(await make("another"), "Self-harm or suicide");
  await alertModerators(d1, "", send, now + 60000);
  assert.deepEqual(mail, ["c@x 3 urgent reports"]);
  await alertModerators(d1, "", send, now + 3700000);
  assert.deepEqual(mail.slice(1), ["c@x Urgent Report"]);

  const act = (id: number, body: object) => call("POST", "/reports/post/" + id, "c", body);
  await act(fine, {});
  await act(spam, { remove: true, copy: true });
  await act(bad, { suspend: 0 });
  assert.deepEqual(copies().map(c => c.content), ["a threat", "spam"]);
  db.exec(`DELETE FROM "user" WHERE id = 'a'`);
  assert.equal(copies().length, 2);

  db.exec("INSERT INTO people (id, name) VALUES ('d', 'fourth'); INSERT INTO \"user\" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('d', '', 'd@x', 1, 0, 0); INSERT INTO session (id, expiresAt, token, createdAt, updatedAt, userId) VALUES ('old', '2020-01-01T00:00:00.000Z', 't1', 0, 0, 'd'), ('new', '2099-01-01T00:00:00.000Z', 't2', 0, 0, 'd')");
  await cleanUp(d1);
  assert.deepEqual([db.prepare("SELECT id FROM session").all().map((s: any) => s.id), copies().length], [["new"], 2]);
  await cleanUp(d1, now + 400 * 86400000);
  assert.equal(copies().length, 0);

  // remembers when you last used the site
  await call("GET", "/me", "d");
  assert.ok((db.prepare(`SELECT active FROM "user" WHERE id = 'd'`).get() as any).active >= now);

  for (let i = 0; i < 60; i++) db.prepare("INSERT INTO reports (person, kind, target, reason) VALUES ('b', 'post', ?, 'Spam')").run("x" + i);
  assert.equal(await report(await (async () => (await call("POST", "/posts", "c", { text: "x" })).data.id)(), "Spam"), 429);
  close();
});

test("finish lessons", async () => {
  const { call, db, close } = await start(), at = "/progress/making-a-game/", mine = async (who = "a") => (await call("GET", "/progress", who)).data.map((p: any) => p.lesson);
  assert.deepEqual([await call("PUT", at + "setup", "", {}), await call("PUT", at + "setup", "nameless", {}), await call("PUT", at + "No%20way", "a", {})].map(r => r.status), [401, 403, 400]);
  for (const lesson of ["setup", "setup", "moving"]) assert.equal((await call("PUT", at + lesson, "a", {})).status, 200);
  assert.deepEqual([await mine(), await mine("b"), await mine("")], [["moving", "setup"], [], []]);
  await call("DELETE", at + "moving", "b");
  await call("DELETE", at + "setup", "a");
  assert.deepEqual(await mine(), ["moving"]);
  db.exec("DELETE FROM people WHERE id = 'a'"); // it goes with the account
  assert.equal(db.prepare("SELECT count(*) AS n FROM progress").get()!.n, 0);
  close();
});

test("lessons have comments, and moderators pin them", async () => {
  const { call, db, close } = await start(), at = "/lessons/making-a-game.setup/comments";
  db.exec("INSERT INTO moderators (person) VALUES ('c')");
  const say = (who: string, text: string, parent?: number, to = at) => call("POST", to, who, { text, parent });
  assert.deepEqual([(await say("a", "hi", undefined, "/lessons/making-a-game.secret/comments")).status, (await call("GET", "/lessons/nope/comments")).status, (await say("", "hi")).status], [404, 404, 401]);
  const { id } = (await say("a", "first")).data, second = (await say("b", "second")).data.id, reply = (await say("b", "a reply", id)).data.id;
  assert.equal((await say("b", "wrong lesson", id, "/lessons/making-a-game.moving/comments")).status, 403);
  const all = async () => (await call("GET", at)).data.map((c: any) => c.id);
  assert.deepEqual([await all(), (await call("GET", "/lessons/making-a-game.moving/comments")).data], [[second, id, reply], []]);

  const change = async (who: string, id: number, body: object) => (await call("PATCH", `${at}/${id}`, who, body)).status;
  assert.deepEqual([await change("a", id, { pinned: true }), await change("", id, { pinned: true }), await change("c", reply, { pinned: true }), await change("c", id, { locked: true }), await change("c", id, { pinned: true })], [403, 403, 403, 403, 200]);
  assert.deepEqual(await all(), [id, reply, second]);
  db.exec(`UPDATE "user" SET twoFactorEnabled = 0`); // pinning takes two-step sign-in, like the rest of what moderators do
  assert.equal(await change("c", id, { pinned: false }), 403);
  assert.deepEqual([await change("b", id, { vote: 1 }), await change("a", id, { text: "First" }), (await call("DELETE", `${at}/${second}`, "a")).status, (await call("DELETE", `${at}/${second}`, "b")).status], [200, 200, 403, 200]);

  const [note] = (await call("GET", "/notifications", "a")).data;
  assert.deepEqual([note.kind, note.lesson, note.text], ["reply", "making-a-game.setup", "a reply"]);
  assert.equal((await call("GET", "/people/orbitkid/comments")).data.comments[0].lesson, "making-a-game.setup");
  db.exec("INSERT INTO blocks (person, blocked) VALUES ('a', 'b')");
  assert.equal((await say("b", "still here?", id)).status, 403);
  close();
});

test("quizzes and tests", async () => {
  const { call, db, close } = await start(), quiz = "/quizzes/game/quiz", final = "/quizzes/game/final";
  const questions = [1, 2, 3, 4, 5].map(n => ({ ask: "q" + n, choices: ["yes", "no"], right: "yes", why: "secret" }));
  for (const [id, test] of [["quiz", 0], ["final", 1]]) db.prepare("INSERT INTO quizzes VALUES ('game', ?, ?, ?)").run(id!, test!, JSON.stringify(questions));
  const answer = (at: string, right: number, who = "a") => call("POST", at, who, { choices: questions.map((_, i) => i < right ? "yes" : "no") });
  const saved = async (who = "a") => (await call("GET", "/progress", who)).data.map((p: any) => [p.lesson, p.score]);

  for (const at of [quiz, final]) assert.deepEqual((await call("GET", at)).data[0], { ask: "q1", choices: ["yes", "no"] }); // no answers in there
  assert.equal((await call("GET", "/quizzes/game/nope")).status, 404);
  assert.deepEqual((await call("POST", quiz + "/check", "", { question: 0, choice: "no" })).data, { right: "yes", why: "secret" });
  for (const [at, body] of [[final, { question: 0, choice: "no" }], [quiz, { question: 9, choice: "no" }], [quiz, { question: "length", choice: "no" }], [quiz, { question: 0, choice: "maybe" }], [quiz, {}]] as const) assert.equal((await call("POST", at + "/check", "a", body)).status, 400);
  for (const choices of [undefined, [], ["yes"], Array(5).fill("maybe"), Array(6).fill("yes")]) assert.equal((await call("POST", final, "a", { choices })).status, 400);

  assert.deepEqual((await answer(final, 3)).data, { right: 3, of: 5, score: 60, best: 60 });
  assert.deepEqual((await answer(final, 4)).data, { right: 4, of: 5, score: 80, best: 80 });
  assert.deepEqual((await answer(final, 1)).data, { right: 1, of: 5, score: 20, best: 80 });
  for (const who of ["", "nameless"]) assert.deepEqual((await answer(final, 5, who)).data, { right: 5, of: 5, score: 100 });
  await call("PUT", "/progress/game/quiz", "a", {});
  await answer(quiz, 2);
  assert.deepEqual([await saved(), await saved("b")], [[["final", 80], ["quiz", 40]], []]);
  close();
});

test("storing only what changed never loses anything", () => {
  let seed = 1;
  const random = (n: number) => (seed = seed * 48271 % 2147483647) % n, line = () => ["}", "", "a", "b", "\\", "x\\n", "é\"", "{", "  go();"][random(9)]!;
  for (let i = 0; i < 3000; i++) {
    const was = Array.from({ length: random(30) }, line), now = [...was];
    for (let n = random(6); n--;) now.splice(random(now.length + 1), random(4), ...Array.from({ length: random(4) }, line));
    const [a, b] = [was, now].map(l => JSON.stringify({ f: l.join("\n"), g: "1" })) as [string, string];
    assert.equal(apply(a, JSON.parse(JSON.stringify(changes(a, b)))), b);
  }
  const same = "\\n".repeat(500_000), start = performance.now(); // a slower way would take minutes on this
  assert.equal(apply(same + "a", changes(same + "a", same + "b")), same + "b");
  assert.ok(performance.now() - start < 5000);
});

test("forks only store what they changed, and don't care what the original does", async () => {
  const { call, db, close } = await start(), open = async (id: string) => (await call("GET", "/" + id)).data;
  const blobs = () => db.prepare("SELECT id, length(data) AS size, base FROM blobs ORDER BY id").all() as { id: number; size: number; base: number | null }[];
  const noise = Array.from({ length: 400 }, (_, i) => `const v${i} = ${Math.sin(i)};`), v1 = { "a.js": noise.join("\n") }, thumb = "/9j/one=";
  const { id, updated } = (await call("POST", "/", "a", { name: "x", files: v1, thumb })).data;
  const fork = (await call("POST", `/${id}/fork`, "b", {})).data, second = (await call("POST", `/${id}/fork`, "c", {})).data;
  assert.equal(blobs().length, 2); // one code and one picture for all three

  const mine = { "a.js": noise.with(200, "mine").join("\n"), "b.js": "new" };
  await call("PUT", `/${fork.id}/files`, "b", { base: fork.updated, files: mine });
  const [whole, , changed] = blobs();
  assert.ok(changed!.base === whole!.id && changed!.size < whole!.size / 20, JSON.stringify(blobs()));

  // a fork of the fork still goes on the same original
  const third = (await call("POST", `/${fork.id}/fork`, "a", { base: mine, files: { ...mine, "c.js": "deeper" } })).data;
  assert.equal(blobs().at(-1)!.base, whole!.id);

  await call("POST", `/${fork.id}/suggest`, "b", { note: "x" });
  await call("PUT", `/${id}/files`, "a", { base: updated, files: { "a.js": "all different" } });
  const check = async () => assert.deepEqual([(await open(fork.id)).files, (await open(second.id)).files, (await open(third.id)).files], [mine, v1, { ...mine, "c.js": "deeper" }]);
  await check();
  const n = (await call("GET", `/${id}/suggestions`)).data[0].id, { files, base } = (await call("GET", `/${id}/suggestions/${n}`)).data;
  assert.deepEqual([files, base], [mine, v1]);

  await call("DELETE", "/" + id, "a");
  await check();
  assert.ok((await open(fork.id)).img);
  for (const [f, who] of [[fork, "b"], [second, "c"], [third, "a"]] as const) await call("DELETE", "/" + f.id, who);
  assert.deepEqual(blobs(), []); // nothing left behind
  close();
});

test("saving over and over doesn't pile up", async () => {
  const { call, db, close } = await start();
  let { id, updated } = (await call("POST", "/", "a", { name: "x", files, thumb: "/9j/one=" })).data;
  for (let i = 0; i < 5; i++) updated = (await call("PUT", `/${id}/files`, "a", { base: updated, files: { a: String(i) }, thumb: `/9j/${i}abc` })).data.updated;
  assert.equal((await call("PUT", `/${id}/files`, "a", { base: 1, files: { a: "late" } })).status, 409);
  assert.equal(db.prepare("SELECT count(*) AS n FROM blobs").get()!.n, 2);
  close();
});

test("saving too fast", async () => {
  const { call, db, close } = await start(1000);
  const { id, updated } = (await call("POST", "/", "a", { name: "x", files })).data;
  const save = (more: object, who = "a") => call("PUT", `/${id}/files`, who, { base: updated, files, ...more });
  assert.deepEqual([(await save({})).status, (await save({})).data.updated], [200, updated]); // nothing changed, so there's nothing to slow down
  const saved = await save({ files: { a: "new" } });
  assert.equal(saved.status, 200); // making it doesn't count as a save
  assert.equal((await save({ base: saved.data.updated, files: { a: "newer" } })).status, 429);
  assert.equal((await call("POST", "/", "a", { name: "y", files })).status, 429);
  assert.equal((await call("POST", `/${id}/fork`, "a", {})).status, 429);
  assert.equal((await call("POST", `/${id}/fork`, "b", {})).status, 201); // only slows down the person doing it
  db.exec("UPDATE programs SET created = created - 1000");
  assert.equal((await call("POST", `/${id}/fork`, "a", {})).status, 201); // right after a save is fine
  db.exec("UPDATE developers SET updated = updated - 1000");
  assert.equal((await save({ base: saved.data.updated, files: { a: "newer" } })).status, 200);
  close();
});

test("locked copies have the code and pictures in them", async () => {
  const { call, db, close } = await start(), thumb = "/9j/one=";
  const { id } = (await call("POST", "/", "a", { name: "x", files, thumb })).data;
  db.prepare("UPDATE people SET picture = ? WHERE id = 'a'").run(id);
  const fork = (await call("POST", `/${id}/fork`, "b", { files: { a: "theirs" } })).data.id;
  await call("POST", `/${fork}/suggest`, "b", { note: "look" });
  const n = (await call("GET", `/${id}/suggestions`)).data[0].id, reason = "Threats or violence";
  assert.deepEqual([await call("POST", `/${id}/report`, "c", { reason }), await call("POST", `/${id}/suggestions/${n}/report`, "c", { reason }), await call("POST", "/people/orbitkid/report", "c", { reason })].map(r => r.status), [200, 200, 200]);
  await call("DELETE", "/" + id, "a");
  const copies = db.prepare("SELECT content FROM evidence ORDER BY id").all().map(c => JSON.parse(c.content as string));
  const same = (jpeg: string) => Buffer.from(jpeg, "base64").equals(Buffer.from(thumb, "base64"));
  assert.deepEqual([copies[0].name, copies[0].files, same(copies[0].jpeg)], ["x", files, true]);
  assert.deepEqual(copies[1], { note: "look", files: { a: "theirs" } });
  assert.deepEqual([copies[2].name, same(copies[2].picture), copies[2].banner], ["orbitkid", true, null]);
  close();
});

test("the main page", () => {
  const start = new Map([["index.html", "<script src='a.js'></script>"], ["a.js", "1"], ["other.html", "o"]]);
  assert.equal(mainOf(start), "index.html");
  const renamed = move(start, "index.html", "game.html");
  assert.deepEqual([mainOf(renamed), list(renamed, "")], ["game.html", ["a.js", "game.html", "other.html"]]);
  assert.ok(sameFiles(move(renamed, "game.html", "index.html"), start)); // back to how it was
  const inside = move(renamed, "game.html", "pages/game.html");
  assert.equal(mainOf(move(inside, "pages/", "p/")), "p/game.html");
  assert.equal(mainOf(move(start, "index.html", "index.txt")), undefined);
  assert.equal(mainOf(remove(setMain(start, "other.html"), "other.html")), "index.html");
  assert.equal(mainOf(remove(inside, "pages/")), undefined);
  assert.equal(mainOf(setMain(start, "gone.html")), "index.html");
  assert.ok(nameError(start, "", ".main"));
  assert.equal(filesError([...renamed]), undefined);
  // a fork that renamed it, sent back to the original
  const { files: merged, clashes } = merge(start, new Map(start).set("a.js", "2"), renamed, "now");
  assert.deepEqual([mainOf(merged), merged.has("index.html"), clashes], ["game.html", false, []]);
  for (const src of ["../a.js", "/a.js"]) assert.match(build(new Map([["p/g.html", `<script src="${src}"></script>`], ["a.js", "1"], [".main", "p/g.html"]])).html, /src="data:text\/javascript/);
  const same = `<script src="https://x.com/a.js"></script><a href="#top">`, page = (html: string, more = {}) => build(new Map(Object.entries({ "index.html": html, "a.js": "1", ...more }))).html;
  assert.equal(page(same), same); // not ours
  for (const name of ["my file.js", "100%.js", "é.js"]) assert.match(page(`<script src="${name}"></script>`, { [name]: "1" }), /src="data:/, name);
  for (const src of ["a.js", "./a.js", "/a.js"]) assert.match(build(new Map([["index.html", `<script src="${src}"></script>`], ["a.js", "1"]])).html, /src="data:text\/javascript/);
});

test("big code and pictures go in R2, and get deleted a week after nothing uses them", async () => {
  const { call, db, close } = await start();
  inR2.clear();
  const junk = (mb: number) => ({ "a.txt": randomBytes(mb * 740_000).toString("base64").replace(/.{1000}/g, "$&\n") });
  const count = (table: string) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n, week = 7 * 86400000;
  const big = junk(4.8), thumb = "/9j/" + randomBytes(30_000).toString("base64");
  assert.equal((await call("POST", "/", "a", { name: "x", files: junk(5.2) })).status, 400);
  const { id, updated } = (await call("POST", "/", "a", { name: "x", files: big, thumb })).data;
  assert.deepEqual((await call("GET", "/" + id)).data.files, big);
  assert.deepEqual([inR2.size, count("trash"), db.prepare("SELECT sum(length(data)) AS n FROM blobs").get()!.n], [2, 0, 0]);

  // small changes stay in the database
  const mine = { ...big, "b.js": "mine" }, fork = (await call("POST", `/${id}/fork`, "b", { base: big, files: mine })).data.id;
  assert.deepEqual([(await call("GET", "/" + fork)).data.files, inR2.size], [mine, 2]);

  // a save that doesn't go through leaves its file in the trash, and so does replacing one
  db.exec("CREATE TRIGGER nope BEFORE UPDATE OF code ON programs BEGIN SELECT RAISE(ABORT, 'no'); END");
  const error = console.error; console.error = () => {};
  assert.equal((await call("PUT", `/${id}/files`, "a", { base: updated, files: junk(1) }).catch(() => ({ status: 500 }))).status, 500);
  console.error = error;
  db.exec("DROP TRIGGER nope");
  assert.deepEqual([inR2.size, count("trash")], [3, 1]);
  assert.equal((await call("PUT", `/${id}/files`, "a", { base: updated, files: { a: "1" } })).status, 200);
  assert.equal(count("trash"), 1); // the fork still needs the first one
  await call("DELETE", "/" + id, "a");
  assert.deepEqual((await call("GET", "/" + fork)).data.files, mine);
  await call("DELETE", "/" + fork, "b");
  assert.deepEqual([count("blobs"), count("trash")], [0, 3]);
  await emptyTrash(fakeD1(db), Date.now() + week - 60000);
  assert.equal(inR2.size, 3);
  await emptyTrash(fakeD1(db), Date.now() + week + 60000);
  assert.deepEqual([inR2.size, count("trash")], [0, 0]);
  close();
});

test("urgent reports on a program that's too big to copy keep its code", async () => {
  const { call, db, close } = await start();
  const big = { "a.txt": randomBytes(3_000_000).toString("base64") }, { id } = (await call("POST", "/", "a", { name: "x", files: big })).data;
  await call("POST", `/${id}/report`, "b", { reason: "Threats or violence" });
  await call("DELETE", "/" + id, "a");
  const { code } = db.prepare("SELECT code FROM evidence").get() as { code: number };
  assert.deepEqual(JSON.parse((await readCode(fakeD1(db), "?", code))!.text), big);
  db.exec("DELETE FROM evidence");
  assert.equal(db.prepare("SELECT count(*) AS n FROM blobs").get()!.n, 0);
  close();
});

test("lists say what kind of program each one is", async () => {
  const { call, close } = await start();
  const make = async (files: object) => (await call("POST", "/", "a", { name: "x", files })).data;
  const type = async (id: string) => (await call("GET", "/?sort=recent")).data.programs.find((p: any) => p.id === id).type;
  const pjs = { ".main": 'a "b".pjs', 'a "b".pjs': "1", "index.html": "" };
  const tricky = { "index.html": JSON.stringify(pjs) }; // only looks like it has a main file
  const page = await make({ "index.html": "hi", "a.pjs": "" });
  assert.equal(await type(page.id), null);
  const save = (files: object, base: number) => call("PUT", `/${page.id}/files`, "a", { base, files });
  assert.equal((await save({ ".main": "a.pjs", "a.pjs": "1" }, page.updated)).status, 200);
  assert.equal(await type(page.id), "pjs");
  const fork = (await call("POST", `/${page.id}/fork`, "b", {})).data;
  assert.equal(await type(fork.id), "pjs");
  assert.equal((await call("GET", "/me", "a")).data.programs[0].type, "pjs");
  const py = await make({ ".main": "main.py", "main.py": "print(1)" });
  assert.equal(await type(py.id), "python");
  assert.equal(await type((await make({ ".main": "a.sql", "a.sql": "SELECT 1;" })).id), "sql");
  assert.equal(await type((await make({ ".main": "a.lua", "a.lua": "print(1)" })).id), "lua");
  assert.equal(await type((await make({ ".main": "a.rb", "a.rb": "puts 1" })).id), "ruby");
  assert.equal(await type((await make({ ".main": "a.c", "a.c": "int main(void) {}" })).id), "c");
  assert.equal(await type((await make({ ".main": "a.cpp", "a.cpp": "int main() {}" })).id), "cpp");
  assert.equal(await type((await make({ ".main": "a.cs", "a.cs": "return;" })).id), "csharp");
  assert.equal(await type((await make({ ".main": "a.glsl", "a.glsl": "void main() {}" })).id), "shader");
  assert.equal(await type((await make({ ".main": "a.blocks", "a.blocks": "{}" })).id), "blocks");
  assert.equal(await type((await make({ ".main": "a.p5", "a.p5": "" })).id), "p5");
  assert.equal(await type((await make({ "index.html": '<script src="https://cdn.jsdelivr.net/npm/p5@2.4.0/lib/p5.min.js"></script>' })).id), null);
  for (const files of [tricky, { ".main": "gone.pjs", "index.html": "" }]) {
    const { data } = await save(files, (await call("GET", "/" + page.id)).data.updated);
    assert.ok(data.updated);
    assert.equal(await type(page.id), null);
  }
  close();
});

test("search engines get a title, a description and a sitemap", async () => {
  const { call, db, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: `</title><script>$& "hi"`, files })).data;
  const asset = async (path: string) => new Response(path === "/lessons.json" ? '["a.b","a.c"]' : `<title>RunThisThing</title>${{ "/program": '<div id="top"></div>', "/profile": '<div id="profile"></div>', "/team": '<h1 id="name"></h1><p id="bio"></p>' }[path] ?? ""}${path}`, { headers: { etag: "x", "content-type": "text/html", "content-security-policy": "frame-ancestors 'none'" } });
  const server = express().use(pages(fakeD1(db), "https://x", asset)).listen(0);
  const get = async (path: string) => { const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`); return { res, text: await res.text() }; };

  for (const path of [`/program/${id}`, `/program/${id}/docs/a/b.md`, `/full/${id}`]) {
    const { res, text } = await get(path);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-security-policy"), "frame-ancestors 'none'");
    assert.notEqual(res.headers.get("etag"), "x");
    assert.ok(text.startsWith("<title>&#60;/title&#62;&#60;script&#62;$&#38; &#34;hi&#34; by orbitkid</title>"), text);
    assert.ok(text.includes("A webpage by orbitkid on RunThisThing. ") && text.includes(`rel="canonical" href="https://x/program/${id}"`));
    assert.ok(text.endsWith(path.startsWith("/full") ? "/full" : "/program"));
  }
  const gone = await get("/program/nope");
  assert.deepEqual([gone.res.status, gone.text], [404, '<title>RunThisThing</title><div id="top"></div>/program']);

  // what it's about comes from the README, and private programs don't give anything away
  await call("PUT", `/${id}/files`, "a", { base: (await call("GET", "/" + id)).data.updated, files: { ...files, "README.md": "# Hi\n\n**Dodge** the [rocks](x)\nand win.\n\nMore" } });
  const { text } = await get("/program/" + id);
  assert.ok(text.includes('content="A webpage by orbitkid on RunThisThing. Dodge the rocks and win."') && text.includes("<h1>&#60;/title&#62;"), text);
  const data = (html: string) => JSON.parse(/ld\+json">(.*?)<\/script>/.exec(html)![1]!);
  assert.deepEqual([data(text).name, data(text).author.url], [`</title><script>$& "hi"`, "https://x/profile/orbitkid"]);
  assert.deepEqual([intro({}), intro({ "GUIDE.md": "no" }), intro({ "readme.md": "# A\n- one\n\n```\nx\n```\n\n" + "word ".repeat(50) }).length], ["", "", 162]);

  db.exec(`UPDATE people SET nick = 'Orbit $& <b>', bio = 'I like "space"' WHERE id = 'a'`);
  await call("POST", "/teams", "a", { name: "Rockets" });
  const me = await get("/profile/orbitkid"), team = await get("/team/Rockets");
  assert.ok(me.text.startsWith("<title>Orbit $&#38; &#60;b&#62; (@orbitkid)</title>") && me.text.includes("has 1 program on RunThisThing. I like &#34;space&#34;") && me.text.includes("<h1>Orbit $&#38; &#60;b&#62;</h1>"), me.text);
  assert.deepEqual([data(me.text)["@type"], data(me.text).mainEntity.alternateName], ["ProfilePage", "orbitkid"]);
  assert.ok(team.text.startsWith("<title>Rockets</title>") && team.text.includes("with 1 member and 0 programs.") && team.text.includes('<h1 id="name">Rockets</h1>'), team.text);
  assert.deepEqual([(await get("/profile/nope")).res.status, (await get("/team/nope")).res.status], [404, 404]);
  db.exec("UPDATE programs SET private = 1");
  assert.equal((await get("/program/" + id)).res.status, 404);
  assert.ok((await get("/profile/orbitkid")).text.includes("has 0 programs"));
  db.exec("UPDATE programs SET private = 0");

  const map = await get("/sitemap.xml");
  assert.match(map.res.headers.get("content-type")!, /xml/);
  assert.match(map.text, new RegExp(`<loc>https://x/program/${id}</loc><lastmod>\\d{4}-`));
  assert.deepEqual(map.text.match(/(?<=x)\/course.*?(?=<)/g), ["/course/a", "/course/a/b", "/course/a/c"]);
  server.close();
  close();
});

test("private programs don't show up anywhere", async () => {
  const { call, db, address, close } = await start();
  db.exec("INSERT INTO people (id, name) VALUES ('d', 'invited'), ('m', 'moddy'); INSERT INTO moderators (person) VALUES ('m'); UPDATE people SET paid = 9e15 WHERE id = 'a'");
  const thumb = "/9j/" + "A".repeat(40), secret = { "index.html": "secretcode" }, older = { "index.html": "secretcode 0" };
  const make = async (who: string, body: object) => (await call("POST", "/", who, body)).data;
  const { id, updated } = await make("a", { name: "Secretname", files: older, thumb });
  await call("PUT", `/${id}/files`, "a", { base: updated, files: secret });
  const version = (await call("GET", `/${id}/versions`, "a")).data.versions[0].id;

  // everything that could point at it, from when it was public
  await call("POST", `/${id}/developers`, "a", { names: ["mossy"] });
  await call("POST", `/${id}/join`, "b");
  await call("POST", `/${id}/developers`, "a", { names: ["invited"] });
  await call("POST", "/teams", "a", { name: "Rockets" });
  assert.equal((await call("POST", "/teams/Rockets/programs", "a", { ids: [id] })).status, 201);
  await call("PUT", "/me", "a", { picture: id, banner: id });
  const post = (await call("POST", "/posts", "a", { text: "look", program: id })).data.id;
  const said = (await call("POST", `/${id}/comments`, "c", { text: "hi" })).data.id;
  await call("POST", `/${id}/comments`, "b", { text: "hello", parent: said });
  const fork = (await call("POST", `/${id}/fork`, "c", { files: { "index.html": "mine" }, base: secret })).data.id;
  await call("PATCH", "/" + fork, "c", { name: "Plain" });
  const sent = (await call("POST", `/${fork}/suggest`, "c", { note: "try this" })).data.id;
  const back = (await call("POST", `/${fork}/fork`, "a", {})).data.id; // a private fork of something public
  await call("PATCH", "/" + back, "a", { name: "Secretname 2" });

  await call("PUT", `/${id}/like`, "c", {});
  await call("PUT", "/people/orbitkid/follow", "c", { level: 1 });
  await call("PUT", "/teams/Rockets/follow", "c", {});
  await call("PATCH", `/posts/${post}`, "d", { hidden: true });
  const news = (await call("GET", "/posts/activity", "c")).data.filter((x: any) => x.id === id).map((x: any) => x.kind);
  assert.deepEqual([news.sort(), (await call("GET", "/liked", "c")).data.length, (await call("GET", `/${fork}/original`, "c")).status], [["program", "team-program"], 1, 200]);

  const hide = (who: string, on: boolean, which = id) => call("PATCH", "/" + which, who, { private: on });
  assert.deepEqual([(await hide("b", true)).status, (await hide("", true)).status], [403, 403]);
  db.exec("UPDATE people SET paid = 0 WHERE id = 'a'");
  assert.equal((await hide("a", true)).status, 403);
  assert.equal((await call("POST", "/", "a", { name: "x", files, private: true })).status, 403);
  db.exec("UPDATE people SET paid = 9e15 WHERE id = 'a'");
  assert.deepEqual([(await hide("a", true)).status, (await hide("a", true, back)).status], [200, 200]);
  const born = await make("a", { name: "Secretname 3", files: secret, private: true });

  const gets: Record<string, string[]> = {
    "programs.ts": ["/at/orbitkid/secretname", "/", "/?q=secret", "/?sort=top", "/?sort=recent", "/?type=webpage", "/liked", "/invites", `/${id}`, `/${fork}/original`, `/${id}/original`, `/${id}/thumb`, `/${id}/forks`, `/${fork}`, `/${fork}/forks`, `/${id}/suggestions`, `/${id}/suggestions/${sent}`, `/${id}/developers`, `/${id}/versions`, `/${id}/versions/${version}`, `/${back}`, `/${born.id}`],
    "comments.ts": [`/${id}/comments`, `/${id}/comments/live`], "posts.ts": ["/posts", "/posts/activity", "/posts?by=orbitkid", `/posts?post=${post}`, `/posts?comment=${said}`],
    "people.ts": ["/me", "/me/hidden", "/people?q=kid", "/people/orbitkid/card", "/people/newperson/comments", "/people/mossy/comments", "/people/orbitkid", "/people/mossy"],
    "help.ts": ["/help-requests", "/help-requests?solved=1", "/help-requests?type=webpage"], "notifications.ts": ["/notifications", "/notifications/live"], "teams.ts": ["/teams", "/teams/Rockets"], "switching.ts": ["/switch"], "progress.ts": ["/progress"], "quizzes.ts": ["/quizzes/making-a-game/final"],
    "pages.ts": ["/sitemap.xml", "/profile/orbitkid", "/team/Rockets"], "reports.ts": ["/reports", "/suspensions", "/new-people", `/reports/program/${id}/pictures`], "usernames.ts": ["/notes/program/" + id, "/usernames/mine", "/usernames"],
    "payments.ts": ["/", "/plan"], "dev.ts": ["/dev/sign-ups", "/dev/promos", "/dev/invites"],
  };
  // a new GET route has to be added above before this passes
  const routes = new URL("../src/server/routes/", import.meta.url);
  for (const file of readdirSync(routes)) for (const [, path] of readFileSync(new URL(file, routes), "utf8").matchAll(/router\.get\("([^"]+)"/g)) {
    const like = new RegExp("^" + (file === "posts.ts" ? "/posts" : "") + path!.replace(/\/$/, "/?").replace(/:\w+/g, "[^/?]+") + "(\\?.*)?$");
    assert.ok(gets[file]?.some(g => like.test(g)), `${file} ${path} isn't checked`);
  }
  const look = async (who: string, at: string) => {
    const res = await fetch(`http://127.0.0.1:${address().port}${at}`, { headers: { who }, redirect: "manual" });
    return { status: res.status, text: await res.text() + (res.headers.get("location") ?? "") };
  };
  const leaks = /secretname|secretcode/i;
  for (const who of ["", "c", "m", "d"]) for (const at of Object.values(gets).flat()) {
    const { text, status } = await look(who, at), invited = who === "d" && /^\/(invites|notifications)$/.test(at);
    if (invited) { assert.match(text, /Secretname/); assert.doesNotMatch(text, /secretcode|thumb|Secretname [23]/); continue; }
    assert.ok(status < 500, `${status} ${at}`);
    assert.doesNotMatch(text, leaks, `${who || "signed out"} ${at}`);
    if (who !== "m" || !at.startsWith("/notes")) for (const hidden of [id, back, born.id]) assert.ok(!text.includes(hidden), `id in ${who} ${at}`);
  }

  // not in the counts either
  const { data: forked } = await call("GET", "/" + fork, "c"), { data: list } = await call("GET", "/", "c");
  assert.deepEqual([forked.forks, list.programs.find((p: any) => p.id === fork).forks, (await call("GET", "/people/newperson")).data.who.comments], [0, 0, 0]);
  const held = async (which: string) => (await fetch(`http://127.0.0.1:${address().port}/${which}/thumb`, { headers: { who: "a" } })).headers.get("cache-control");
  assert.equal(await held(id), "no-store");

  // it's the same as one that was never there
  const gone = await look("c", "/ffffffffffff");
  for (const at of ["", "/thumb", "/forks", "/original", "/suggestions", "/developers", "/versions", "/versions/" + version]) assert.deepEqual(await look("c", `/${id}${at}`), gone);
  const tries: [string, string, object?][] = [["PUT", "/like"], ["DELETE", "/like"], ["POST", "/report", { reason: "x" }], ["POST", "/fork", {}], ["PATCH", "", { name: "x" }], ["DELETE", ""], ["POST", "/developers", { names: ["newperson"] }],
    ["PUT", "/owner", { name: "newperson" }], ["DELETE", "/owner"], ["PUT", "/files", { base: 0, files }], ["POST", `/suggestions/${sent}/close`], ["POST", `/suggestions/${sent}/report`, { reason: "x" }], ["POST", "/suggest", { note: "x" }],
    ["POST", "/comments", { text: "x" }], ["PATCH", `/comments/${said}`, { vote: 1 }], ["POST", "/versions"], ["DELETE", `/versions/${version}`], ["DELETE", `/comments/${said}`], ["POST", `/comments/${said}/report`, { reason: "x" }]];
  for (const [method, at, body] of tries) {
    const [one, other] = [await call(method, `/${id}${at}`, "c", body), await call(method, `/ffffffffffff${at}`, "c", body)];
    assert.deepEqual([one.status, one.data], [404, other.data], method + at);
  }
  assert.equal((await call("POST", `/${fork}/suggest`, "c", { note: "again" })).status, 400);

  // its developers still have it, without comments, forks, teams or pictures of it
  for (const who of ["a", "b"]) assert.deepEqual([(await call("GET", "/" + id, who)).data.files, (await call("GET", "/" + id, who)).data.runsAt], [secret, "private-runthisthing-" + id]);
  assert.ok((await call("GET", "/people/orbitkid", "b")).data.programs.some((p: any) => p.id === id && p.private));
  assert.deepEqual([(await call("GET", `/${id}/comments`, "a")).status, (await call("POST", `/${id}/comments`, "a", { text: "x" })).status, (await call("POST", `/${id}/fork`, "b", {})).status], [404, 404, 403]);
  assert.deepEqual([(await call("POST", "/teams/Rockets/programs", "a", { ids: [id] })).status, (await call("POST", "/posts", "a", { text: "x", program: id })).status], [403, 403]);
  const plain = (await call("POST", "/posts", "a", { text: "plain" })).data.id;
  assert.equal((await call("PATCH", "/posts/" + plain, "a", { text: "plain", program: id })).status, 403);
  await call("PUT", `/${id}/pin`, "b");
  assert.ok(!JSON.stringify((await call("GET", "/people/mossy", "c")).data).includes(id));

  // search engines get the same thing as for one that was never there
  const server = express().use(pages(fakeD1(db), "https://x", async path => new Response(path === "/lessons.json" ? "[]" : "<title>RunThisThing</title>" + path))).listen(0);
  for (const [at, status] of [[`/program/${id}`, 404], [`/full/${id}`, 404], ["/profile/orbitkid", 200], ["/team/Rockets", 200]] as const) {
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${at}`), text = await res.text();
    assert.equal(res.status, status);
    assert.doesNotMatch(text, leaks, at);
    assert.ok(!text.includes(id), at);
  }
  const page = async (at: string) => { const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${at}`); return [res.status, await res.text()]; };
  for (const at of ["/program/", "/full/"]) assert.deepEqual(await page(at + id), await page(at + "ffffffffffff"));
  const map = String((await page("/sitemap.xml"))[1]);
  assert.deepEqual([map.includes(fork), ...[id, back, born.id].map(p => map.includes(p))], [true, false, false, false]);
  server.close();
  await call("PUT", "/me", "a", { picture: id });
  assert.equal((await call("GET", "/me", "a")).data.img, null);

  // moderators only get in while it's reported, and the owner can't report their own
  assert.deepEqual([(await call("GET", "/" + id, "m")).status, (await call("POST", `/${id}/report`, "a", { reason: "x" })).status, (await call("POST", `/${id}/report`, "b", { reason: "x" })).status], [404, 403, 200]);
  assert.deepEqual([(await call("GET", "/" + id, "m")).status, (await call("GET", "/" + id, "c")).status, (await call("POST", `/${id}/fork`, "m", {})).status], [200, 404, 403]);
  await call("POST", `/reports/program/${id}`, "m", {});
  assert.equal((await call("GET", "/" + id, "m")).status, 404);

  // joining lets you in, leaving shuts you out
  assert.deepEqual([(await call("GET", "/" + id, "d")).status, (await call("POST", `/${id}/join`, "c")).status, (await call("POST", `/${id}/join`, "d")).status, (await call("GET", "/" + id, "d")).status], [404, 403, 200, 200]);
  assert.deepEqual([(await call("POST", `/${id}/leave`, "d")).status, (await call("GET", "/" + id, "d")).status], [200, 404]);

  // it stays private when the upgrade runs out, and going public doesn't need one
  db.exec("UPDATE people SET paid = 1 WHERE id = 'a'");
  assert.deepEqual([(await call("GET", "/" + id, "c")).status, (await call("GET", "/" + id, "a")).status, (await call("PUT", `/${id}/files`, "a", { base: (await call("GET", "/" + id, "a")).data.updated, files })).status], [404, 200, 200]);
  assert.deepEqual([(await hide("a", false)).status, (await call("GET", "/" + id, "c")).status, (await call("GET", `/${id}/comments`, "c")).data.length], [200, 200, 2]);
  close();
});

test("private programs can't share an address with anyone", () => {
  assert.ok(!nameRule.test(privateName("0123456789ab")));
  assert.equal(privateId(privateName("0123456789ab")), "0123456789ab");
  assert.ok(privateName("0123456789ab").length < 64);
});

test("nickname effects only show while the upgrade lasts", async () => {
  const { call, db, close } = await start();
  const { id } = (await call("POST", "/", "c", { name: "x", files })).data;
  const put = async (effect?: unknown) => (await call("PUT", "/me", "a", { nick: "Orbit", effect })).status;
  assert.deepEqual([await put("#ff3b1f #ffc21a glow"), await put("")], [403, 200]);
  db.exec("UPDATE people SET paid = 9e15 WHERE id = 'a'");
  assert.deepEqual([await put("#ff0000"), await put("rainbow"), await put("glow"), await put("#ff0000 glow"), await put("#ff0000 #00ff00"), await put("#ff0000 "), await put("#ff3b1f #ffc21a glow"), await put('#ff0000" onclick="'), await put(["rainbow"]), await put({}), await put()], [200, 200, 400, 400, 400, 400, 200, 400, 400, 400, 200]);
  const made = [await call("POST", "/posts", "a", { text: "hi" }), await call("POST", `/${id}/comments`, "a", { text: "hi" })];
  assert.deepEqual(made.map(m => m.data.byEffect), ["#ff3b1f #ffc21a glow", "#ff3b1f #ffc21a glow"]);
  const shown = async () => {
    const [who, card, posts, comments] = (await Promise.all(["/people/orbitkid", "/people/orbitkid/card", "/posts?by=orbitkid", `/${id}/comments`].map(at => call("GET", at, "")))).map(r => r.data);
    return [who.who.effect, card.effect, posts[0].byEffect, comments[0].byEffect];
  };
  assert.deepEqual(await shown(), ["#ff3b1f #ffc21a glow", "#ff3b1f #ffc21a glow", "#ff3b1f #ffc21a glow", "#ff3b1f #ffc21a glow"]);
  db.exec("UPDATE people SET paid = 1 WHERE id = 'a'");
  assert.deepEqual(await shown(), ["", "", "", ""]);
  db.exec("UPDATE people SET paid = 9e15 WHERE id = 'a'");
  assert.equal((await shown())[0], "#ff3b1f #ffc21a glow"); // they get it back
  assert.deepEqual([await put(""), (await shown())[0]], [200, ""]);
  close();
});

test("people who join before 2027 are beta testers", async t => {
  const { call, db, close } = await start(), ends = Date.UTC(2027, 0, 1, 5);
  t.mock.timers.enable({ apis: ["Date"], now: ends - 1 });
  const join = async (who: string, name: string) => (await call("PUT", "/me", who, { name })).status, put = async (who: string, effect: string) => (await call("PUT", "/me", who, { effect })).status;
  const has = (who: string) => ({ ...db.prepare("SELECT joined, paid, promo FROM people WHERE id = ?").get(who) });
  assert.deepEqual([await join("d", "early"), has("d")], [200, { joined: ends - 1, paid: 8.64e15, promo: "beta tester" }]);
  t.mock.timers.setTime(ends);
  assert.deepEqual([await join("e", "late"), has("e")], [200, { joined: ends, paid: 0, promo: null }]);
  assert.deepEqual([await put("d", "#14a85a #1fb8d6 beta"), await put("e", "#14a85a #1fb8d6 beta"), await put("e", "#14a85a #1fb8d6 beta")], [200, 403, 403]);
  db.exec("UPDATE people SET paid = 9e15 WHERE id = 'e'"); // upgrading later doesn't make you one
  assert.deepEqual([await put("e", "#14a85a #1fb8d6 beta"), await put("e", "#14a85a #1fb8d6 beta"), await put("e", "#ff3b1f #ffc21a glow")], [403, 403, 200]);
  close();
});

test("nickname effects leave emoji alone", () => assert.deepEqual(splitNick("a🚀👩‍🚀b7"), ["a", "🚀👩‍🚀", "b7"]));
test("ripple moves each letter by itself, with its accents", () => assert.deepEqual(splitNick("ae\u0301 <👩‍🚀", "#ff0000 #00ff00 ripple").filter((_, i) => i % 2), ["a", "e\u0301", " ", "<", "👩‍🚀"]));

test("version history", async () => {
  const { call, db, close } = await start();
  const noise = (n: number) => ({ "a.js": Array.from({ length: 400 }, (_, i) => `const v${i} = ${Math.sin(i + (i === 7 ? n : 0))};`).join("\n") });
  const count = (table: string) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n;
  let { id, updated } = (await call("POST", "/", "a", { name: "x", files: noise(0) })).data;
  const save = async (files: object, who = "a") => { const { status, data } = await call("PUT", `/${id}/files`, who, { base: updated, files }); updated = data.updated; return status; };
  const list = async (who = "a") => (await call("GET", `/${id}/versions`, who)).data.versions, has = async (who: string) => (await call("GET", "/" + id, who)).data.history;
  const point = async (who = "a") => (await call("POST", `/${id}/versions`, who, {})).status;
  const open = async (n: number) => (await call("GET", `/${id}/versions/${(await list())[n].id}`, "a")).data.files;

  // nothing's kept without the upgrade
  await save(noise(1));
  assert.deepEqual([await point(), await list(), await has("a"), count("blobs")], [403, [], false, 1]);

  db.exec("UPDATE people SET paid = 9e15 WHERE id = 'a'");
  await call("POST", `/${id}/developers`, "a", { names: ["mossy"] });
  await call("POST", `/${id}/join`, "b");
  const first = updated;
  assert.deepEqual([await point("b"), await point(), await point("c"), await point("")], [201, 409, 403, 403]); // only once for the same thing
  await save(noise(2), "b");
  await save(noise(2)); // the same thing again
  let all = await list("b");
  assert.deepEqual(all.map((v: any) => [v.by, v.checkpoint]), [["orbitkid", 0], ["mossy", 1]]);
  assert.equal(all[0].created, first);
  await save(noise(3));
  assert.deepEqual([(await list()).length, await open(0), await open(1)], [2, noise(2), noise(1)]); // just the last one, and the checkpoint
  assert.deepEqual([await has("a"), await has("b"), await has("c"), await has("")], [true, true, false, false]);
  const sizes = db.prepare("SELECT length(data) AS n FROM blobs ORDER BY id").all().map(b => Number(b.n));
  assert.ok(sizes.length === 3 && sizes[1]! < sizes[0]! / 20 && sizes[2]! < sizes[0]! / 20, String(sizes)); // only what's different

  // going back to the last one swaps them, over and over
  for (const [back, was] of [[2, 3], [3, 2], [2, 3]] as const) {
    assert.equal(await save(await open(0)), 200);
    assert.deepEqual([(await call("GET", "/" + id)).data.files, await open(0), (await list()).length], [noise(back), noise(was), 2]);
  }

  // only developers see them, only the owner and whoever saved it delete them, and not through another program
  const other = (await call("POST", "/", "c", { name: "y", files })).data.id;
  all = await list();
  const at = (n: number, of = id) => `/${of}/versions/${all[n].id}`;
  for (const who of ["", "c"]) assert.deepEqual([(await call("GET", `/${id}/versions`, who)).status, (await call("GET", at(0), who)).status, (await call("DELETE", at(0), who)).status], [403, 403, 403]);
  assert.deepEqual([(await call("GET", at(0, other), "c")).status, (await call("DELETE", at(0, other), "c")).status], [404, 403]);
  await point("a");
  all = await list();
  assert.deepEqual([(await call("GET", at(1), "b")).data.canDelete, (await call("DELETE", at(1), "b")).status, (await call("DELETE", at(2), "b")).status, (await call("DELETE", at(1), "a")).status], [0, 403, 200, 200]);
  assert.equal((await list()).length, 1);

  // a save that loses to someone else's doesn't change the last one
  assert.equal((await call("PUT", `/${id}/files`, "a", { base: 1, files })).status, 409);
  assert.deepEqual(await open(0), noise(3));

  // ten checkpoints, and they don't push each other out
  const made: number[] = [];
  for (let i = 0; i < 11; i++) { await save({ a: String(i) }); made.push(await point()); }
  assert.deepEqual([made, (await list()).length, await open(0), await open(10)], [[...Array(10).fill(201), 409], 11, { a: "9" }, { a: "0" }]);

  // checkpoints stay when the upgrade runs out, but there aren't new ones
  db.exec("UPDATE people SET paid = 1 WHERE id = 'a'");
  await save(noise(5));
  all = await list();
  assert.deepEqual([all.length, all.every((v: any) => v.checkpoint), await has("a"), await open(9), await point()], [10, true, true, { a: "0" }, 403]);

  await call("DELETE", "/" + id, "a");
  await call("DELETE", "/" + other, "c");
  assert.deepEqual([count("versions"), count("blobs")], [0, 0]); // nothing left behind
  close();
});

test("how much each plan saves", () => {
  assert.deepEqual([saving("year"), saving("month"), saving("year", 50), saving("month", 50), saving("month", 33)], [37, 0, 68, 50, 33]);
  const page = readFileSync(new URL("../pages/upgrade.html", import.meta.url), "utf8");
  for (const part of [`<b>${money(prices.year)}</b> a year`, `<b>${money(prices.month)}</b> a month`, `Save ${saving("year")}%`]) assert.ok(page.includes(part), part);
});

test("upgrading through Stripe", async () => {
  const { cancelLeft, payments, signed, webhook } = await import("../src/server/routes/payments.ts");
  const { createHmac } = await import("node:crypto");
  const db = new DatabaseSync(":memory:"), d1 = fakeD1(db);
  for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
  db.exec(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('a', '', 'a@x', 1, 0, 0), ('b', '', 'b@x', 1, 0, 0)`);
  db.exec("INSERT INTO people (id, name) VALUES ('a', 'orbitkid'), ('b', 'mossy')");
  // a pretend Stripe
  const subs = new Map<string, any>(), asked: string[] = [], realFetch = globalThis.fetch;
  let down = false;
  const sub = (id: string, status: string, person: string | undefined, end = 2000000000) => subs.set(id, { id, status, customer: "cus_" + person, metadata: person ? { person } : {}, items: { data: [{ current_period_end: end, price: { unit_amount: 1000, recurring: { interval: "year" } } }] } });
  globalThis.fetch = async (url, init) => {
    const to = String(url);
    if (!to.startsWith("https://api.stripe.com/v1/")) return realFetch(url, init);
    const path = to.slice(26), method = init?.method ?? "GET", body = Object.fromEntries(new URLSearchParams(String(init?.body ?? "")));
    asked.push(`${method} ${path}` + (init?.body ? " " + JSON.stringify(body) : ""));
    if (down) return Response.json({ error: { message: "down" } }, { status: 500 });
    if (path.startsWith("prices?")) return Response.json({ data: path.includes("upgrade_month") ? [{ id: "price_m", unit_amount: 200 }] : [{ id: "price_y", unit_amount: 1500 }] });
    if (path === "coupons") return Response.json(body.id === "off-50-year-12" ? { error: { message: "Coupon already exists" } } : {}, { status: body.id === "off-50-year-12" ? 400 : 200 });
    if (path === "invoices/create_preview") return Response.json({ total_excluding_tax: 50 });
    if (path === "checkout/sessions") return Response.json({ url: "https://checkout.stripe.com/c/1" });
    if (path.startsWith("checkout/sessions/")) return Response.json({ client_reference_id: "a", subscription: "sub_1" });
    if (path === "billing_portal/sessions") return Response.json({ url: "https://billing.stripe.com/p/1" });
    if (path.startsWith("subscriptions?customer=")) return Response.json({ data: [...subs.values()].filter(s => s.customer === path.split("=")[1] && s.status !== "canceled") });
    if (path.startsWith("charges/")) return Response.json({ customer: "cus_a" });
    const s = subs.get(path.split("/")[1]!);
    if (!s) return Response.json({ error: { message: "No such subscription" } }, { status: 404 });
    if (method === "DELETE") s.status = "canceled";
    if (body.cancel_at_period_end) Object.assign(s, body.cancel_at_period_end === "true" ? { cancel_at_period_end: true, cancel_at: s.items.data[0].current_period_end } : { cancel_at_period_end: false, cancel_at: null });
    if (body.cancel_at === "") s.cancel_at = null;
    return Response.json(s);
  };
  const who = async (req: express.Request) => req.get("who") || undefined, setup = { site: "http://x", key: "sk_test", hook: "whsec_x" };
  const server = express().post("/stripe", express.raw({ type: "*/*" }), webhook(d1, setup)).use("/upgrade", express.json(), payments(d1, who, setup)).use("/closed", express.json(), payments(d1, who, { site: "http://x" })).listen(0);
  const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (path: string, who = "", body: object = {}) => { const r = await fetch(at + path, { method: "POST", headers: { who, "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, data: await r.json() as any }; };
  const sign = (body: string, t = Math.floor(Date.now() / 1000), secret = "whsec_x") => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")},v0=00`;
  const event = async (type: string, object: object, signature?: string) => {
    const body = JSON.stringify({ type, data: { object } });
    return (await fetch(at + "/stripe", { method: "POST", headers: { "Stripe-Signature": signature ?? sign(body), "Content-Type": "application/json" }, body })).status;
  };
  const person = (id: string) => ({ ...db.prepare("SELECT paid, customer, subscription FROM people WHERE id = ?").get(id) }) as any;

  const open = async (path: string) => (await (await fetch(at + path)).json() as any).open;
  assert.deepEqual([await open("/upgrade"), await open("/closed")], [true, false]); // the notice stays up until there is a key
  assert.equal((await call("/upgrade")).status, 401);
  assert.equal((await call("/closed", "a")).status, 503);
  assert.equal((await call("/upgrade", "nameless")).status, 403);
  prices.month = 300; // Stripe still says $2
  assert.equal((await fetch(at + "/upgrade", { method: "POST", headers: { who: "a", "Content-Type": "application/json" }, body: '{"every":"month"}' })).status, 500);
  assert.ok(!asked.some(a => a.startsWith("POST checkout")));
  prices.month = 200;
  const started = await call("/upgrade", "a", { every: "month" });
  assert.equal(started.data.url, "https://checkout.stripe.com/c/1");
  const sent = JSON.parse(asked.find(a => a.startsWith("POST checkout/sessions"))!.slice(23));
  assert.deepEqual([sent["line_items[0][price]"], sent["managed_payments[enabled]"], sent["subscription_data[metadata][person]"], sent.customer_email, sent.mode], ["price_m", "true", "a", "a@x", "subscription"]);
  assert.equal((await call("/upgrade/manage", "a")).status, 404); // nothing paid yet

  // only Stripe can say someone paid
  sub("sub_1", "active", "a");
  assert.equal(await event("customer.subscription.created", { id: "sub_1" }, "t=1,v1=" + "0".repeat(64)), 400);
  assert.equal(await event("customer.subscription.created", { id: "sub_1" }, sign("{}")), 400);
  const late = JSON.stringify({ type: "customer.subscription.created", data: { object: { id: "sub_1" } } });
  assert.equal(await signed(late, sign(late, Math.floor(Date.now() / 1000) - 301), "whsec_x"), false);
  assert.equal(await signed(late, sign(late, undefined, "whsec_other"), "whsec_x"), false);
  assert.equal(person("a").paid, 0);
  // coming back from paying before the event does, and only for your own payment
  assert.equal((await call("/upgrade/done", "a", { session: "../charges" })).status, 400);
  await call("/upgrade/done", "b", { session: "cs_test_1" });
  assert.deepEqual([person("a").paid, person("b").paid], [0, 0]);
  await call("/upgrade/done", "a", { session: "cs_test_1" });
  assert.equal(person("a").paid, 2000000000000);
  db.exec("UPDATE people SET paid = 0, customer = NULL, subscription = NULL");
  assert.equal(await event("checkout.session.completed", { subscription: "sub_1" }), 200);
  assert.deepEqual(person("a"), { paid: 2000000000000, customer: "cus_a", subscription: "sub_1" });
  assert.equal((await call("/upgrade", "a")).status, 409);
  assert.equal((await call("/upgrade/manage", "a")).data.url, "https://billing.stripe.com/p/1");

  // canceling keeps the time that's paid for, and it can be undone, even if it was done on Stripe's page
  const plan = async (who: string) => await (await fetch(at + "/upgrade/plan", { headers: { who } })).json() as any;
  const now = { cents: 1000, every: "year", until: 2000000000000, ending: false, failing: false };
  assert.deepEqual([await plan("a"), await plan("b"), await plan("")], [now, {}, {}]);
  assert.equal((await call("/upgrade/cancel", "b")).status, 404);
  assert.equal((await call("/upgrade/cancel")).status, 404);
  assert.equal((await call("/upgrade/cancel", "a")).status, 200);
  assert.deepEqual([await plan("a"), person("a").paid], [{ ...now, ending: true }, 2000000000000]);
  await call("/upgrade/cancel", "a", { keep: true });
  assert.deepEqual(await plan("a"), now);
  subs.get("sub_1").cancel_at = 2000000000;
  assert.equal((await plan("a")).ending, true);
  await call("/upgrade/cancel", "a", { keep: true });
  assert.deepEqual(await plan("a"), now);

  // with a payment failing it ends right away, so Stripe stops trying the card
  sub("sub_1", "past_due", "a");
  assert.equal((await plan("a")).failing, true);
  await call("/upgrade/cancel", "a");
  assert.deepEqual([subs.get("sub_1").status, person("a"), await plan("a")], ["canceled", { paid: 0, customer: "cus_a", subscription: null }, {}]);

  // paying in two tabs only keeps the first one
  for (const id of ["sub_1", "sub_2"]) sub(id, "active", "a");
  for (const id of ["sub_1", "sub_2", "sub_1"]) assert.equal(await event("checkout.session.completed", { subscription: id }), 200);
  await event("customer.subscription.deleted", { id: "sub_2" });
  assert.deepEqual([subs.get("sub_1").status, subs.get("sub_2").status, person("a").subscription], ["active", "canceled", "sub_1"]);
  // but one that ran out doesn't get in the way
  db.exec("UPDATE people SET paid = 1 WHERE id = 'a'");
  sub("sub_2", "active", "a");
  await event("checkout.session.completed", { subscription: "sub_2" });
  assert.deepEqual([subs.get("sub_2").status, person("a").subscription], ["active", "sub_2"]);
  db.exec("UPDATE people SET paid = 0, subscription = NULL WHERE id = 'a'");

  // tips: one time, and only sensible amounts
  assert.equal((await call("/closed/tip", "", { amount: 5 })).status, 503);
  for (const amount of [0.5, 501, "x", undefined, -5]) assert.equal((await call("/upgrade/tip", "", { amount })).status, 400);
  assert.equal((await call("/upgrade/tip", "", { amount: "7.29" })).data.url, "https://checkout.stripe.com/c/1");
  const tip = JSON.parse(asked.findLast(a => a.startsWith("POST checkout/sessions"))!.slice(23));
  assert.deepEqual([tip.mode, tip["line_items[0][price_data][unit_amount]"], tip["managed_payments[enabled]"]], ["payment", "729", undefined]);

  // promo codes work without Stripe, and last through whatever Stripe says and the code being taken down
  const code = "a-very-long-pretend-code-1", promo = (who: string, code: string) => call("/closed/promo", who, { code });
  db.exec(`INSERT INTO promos (code, created) VALUES ('${code}', 0)`);
  assert.deepEqual([(await promo("", code)).status, (await promo("b", "nope")).status, (await promo("b", code.toUpperCase())).status, person("b").paid], [401, 404, 404, 0]);
  sub("sub_1", "active", "a");
  await event("customer.subscription.updated", { id: "sub_1" });
  assert.equal((await promo("a", code)).status, 409); // or they'd keep paying
  assert.deepEqual([(await promo("b", ` ${code} `)).data, person("b").paid], [{ percent: 100, months: null, every: null, note: "" }, 0]); // only says what it gives
  assert.equal((await call("/closed/promo", "b", { code: ` ${code} `, yes: true })).status, 200);
  db.exec("DELETE FROM promos");
  sub("sub_b", "active", "b");
  await event("customer.subscription.created", { id: "sub_b" });
  assert.equal(person("b").paid, 8.64e15);
  subs.get("sub_b").status = "canceled";
  await event("customer.subscription.deleted", { id: "sub_b" });
  assert.deepEqual(person("b"), { paid: 8.64e15, customer: "cus_b", subscription: null });

  // every rule a code can have
  for (const id of ["c", "d"]) db.exec(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('${id}', '', '${id}@x', 1, 0, 0); INSERT INTO people (id, name) VALUES ('${id}', 'person-${id}')`);
  const put = (code: string, more: object) => { const p = { created: 0, ...more }; db.prepare(`INSERT INTO promos (code, ${Object.keys(p)}) VALUES (?, ${Object.keys(p).map(() => "?")})`).run(code, ...Object.values(p)); };
  const yes = (who: string, code: string) => call("/upgrade/promo", who, { code, yes: true }), said = async (who: string, code: string) => (await promo(who, code)).data.error;
  put("ended", { ends: Date.now() - 1 });
  put("once", { uses: 1, months: 3 });
  put("fresh", { fresh: 1 });
  put("half", { percent: 50, months: 3 });
  put("yearly", { percent: 90, months: 18, every: "year" });
  assert.equal(await said("c", "ended"), "That code ended.");
  assert.equal((await yes("c", "once")).status, 200);
  const months = (person("c").paid - Date.now()) / 86400000 / 30.4;
  assert.ok(months > 2.8 && months < 3.2);
  assert.equal(await said("d", "once"), "That code is all used up.");
  db.exec("UPDATE people SET paid = 5 WHERE id = 'c'"); // it ran out
  assert.deepEqual([await said("c", "once"), await said("c", "fresh"), await said("d", "fresh")], ["You already used that code.", "That code is only for people who haven't upgraded before.", undefined]);

  // the ones that cost something go through Stripe, and count once they've paid
  assert.equal((await promo("d", "half")).status, 503); // upgrades aren't open there
  assert.deepEqual([(await yes("d", "half")).data.percent, person("d").paid], [50, 0]);
  const pay = async (every: string, code: string) => {
    const { status } = await call("/upgrade", "d", { every, code });
    const said = asked.splice(0), body = (path: string) => JSON.parse(said.find(a => a.startsWith("POST " + path + " "))?.slice(6 + path.length) ?? "{}"), paying = body("checkout/sessions");
    return [status, body("coupons").duration_in_months, body("coupons").percent_off, paying["discounts[0][coupon]"], paying["subscription_data[metadata][promo]"]];
  };
  asked.length = 0;
  assert.deepEqual(await pay("month", "half"), [200, "3", "50", "off-50-month-3", "half"]);
  assert.deepEqual(await pay("year", "half"), [200, "12", "50", "off-50-year-12", "half"]);
  assert.deepEqual(await pay("year", "yearly"), [200, "24", "90", "off-90-year-24", "yearly"]);
  for (const [every, code] of [["month", "yearly"], ["year", "nope"], ["year", "ended"], ["year", "fresh"]] as const) assert.deepEqual(await pay(every, code), [400, undefined, undefined, undefined, undefined]);
  sub("sub_d", "active", "d");
  subs.get("sub_d").metadata.promo = "half";
  for (let i = 0; i < 2; i++) await event("customer.subscription.updated", { id: "sub_d" });
  assert.deepEqual({ ...db.prepare("SELECT count(*) AS n FROM promo_uses WHERE code = 'half'").get() }, { n: 1 });
  assert.equal((await plan("d")).cents, 50); // the next payment, not the normal price
  subs.get("sub_d").status = "canceled";
  await event("customer.subscription.deleted", { id: "sub_d" });
  assert.deepEqual([person("d").paid, await said("d", "half")], [0, "You already used that code."]);
  db.exec("DELETE FROM people WHERE id = 'd'"); // the use still counts
  assert.equal(db.prepare("SELECT count(*) AS n FROM promo_uses WHERE code = 'half'").get()!.n, 1);

  // renewing moves the date. The event's own copy is ignored, so an old event can't undo a newer one
  sub("sub_1", "past_due", "a", 2100000000);
  await event("customer.subscription.updated", { id: "sub_1", status: "canceled" });
  assert.equal(person("a").paid, 2100000000000);
  sub("sub_old", "canceled", "a");
  await event("customer.subscription.deleted", { id: "sub_old" });
  assert.equal(person("a").paid, 2100000000000);
  sub("sub_dash", "active", undefined); // made in the Dashboard
  await event("customer.subscription.created", { id: "sub_dash" });
  assert.equal(subs.get("sub_dash").status, "active");

  // a partial refund changes nothing, a full one or a dispute ends it
  await event("charge.refunded", { customer: "cus_a", refunded: false });
  assert.equal(subs.get("sub_1").status, "past_due");
  await event("charge.dispute.created", { charge: "ch_1" });
  assert.equal(subs.get("sub_1").status, "canceled");
  await event("customer.subscription.deleted", { id: "sub_1" });
  assert.deepEqual(person("a"), { paid: 0, customer: "cus_a", subscription: null });

  // paying, then deleting the account, stops the subscription
  sub("sub_2", "active", "b");
  await event("customer.subscription.created", { id: "sub_2" });
  db.exec(`DELETE FROM "user" WHERE id = 'b'`);
  down = true;
  await cancelLeft(d1, "sk_test");
  assert.equal(db.prepare("SELECT count(*) AS n FROM cancels").get()!.n, 1); // tries again later
  down = false;
  await cancelLeft(d1, "sk_test");
  assert.equal(subs.get("sub_2").status, "canceled");
  assert.equal(db.prepare("SELECT count(*) AS n FROM cancels").get()!.n, 0);
  sub("sub_3", "active", "b"); // and one that shows up after
  await event("customer.subscription.created", { id: "sub_3" });
  assert.equal(subs.get("sub_3").status, "canceled");

  globalThis.fetch = realFetch;
  server.close();
});

test("reported programs hide until a moderator looks", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO people (id, name) VALUES ('d', 'dee'), ('e', 'eve'), ('m', 'mod'); INSERT INTO moderators (person) VALUES ('m')");
  const sexual = "Sexual content or a child in danger", make = async (who = "a") => (await call("POST", "/", who, { name: "Space Dodge", files, thumb: "/9j/4AAQ" })).data.id as string;
  const flagIt = (id: string, who: string, reason: string) => call("POST", `/${id}/report`, who, { reason, details: "" }), seen = async (id: string, who = "") => (await call("GET", "/" + id, who)).status === 200;

  const id = await make();
  await flagIt(id, "b", sexual);
  assert.deepEqual([await seen(id), await seen(id, "b"), await seen(id, "a"), await seen(id, "m")], [false, false, true, true]);
  assert.equal((await call("GET", `/${id}/thumb`)).status, 404);
  assert.deepEqual([(await call("GET", "/" + id, "a")).data.private, (await call("GET", "/" + id, "a")).data.img], [2, ""]);
  db.exec("UPDATE people SET paid = 9e15 WHERE id = 'a'");
  for (const to of [true, false]) assert.equal((await call("PATCH", "/" + id, "a", { private: to })).status, 403); // no way around it
  assert.equal((await call("POST", `/${id}/fork`, "a", {})).status, 403);

  // suspending someone doesn't bring it back, keeping it does
  const answer = (id: string, body: object) => call("POST", `/reports/program/${id}`, "m", body);
  assert.equal((await answer(id, { suspend: 1 })).data.waiting, true);
  assert.equal(await seen(id), false);
  assert.equal((await answer(id, {})).status, 200);
  assert.deepEqual([await seen(id), (await call("GET", "/" + id)).data.private], [true, 0]);
  // and nobody can hide it again until its code changes
  await flagIt(id, "c", sexual);
  assert.equal(await seen(id), true);
  db.prepare("UPDATE programs SET updated = ? WHERE id = ?").run(Date.now() + 1000, id);
  await flagIt(id, "d", sexual);
  assert.equal(await seen(id), false);

  db.exec("DELETE FROM suspensions");
  // anything else takes 3 people, and suspended ones don't count
  const two = await make();
  db.exec("INSERT INTO suspensions (person, until, created) VALUES ('e', NULL, 0)");
  for (const who of ["b", "c", "e"]) await flagIt(two, who, "Spam");
  assert.equal(await seen(two), true);
  await flagIt(two, "d", "Spam");
  assert.equal(await seen(two), false);
  const three = await make();
  await flagIt(three, "e", sexual);
  assert.equal(await seen(three), true);

  // one person can't hide everything, and a private program stays private
  const lots: string[] = [];
  for (let i = 0; i < 6; i++) { db.exec("UPDATE developers SET updated = 0"); lots.push(id && (db.prepare("INSERT INTO programs (id, owner, name, created, updated, code) SELECT ?, 'a', 'x', 1, 1, code FROM programs WHERE id = ? RETURNING id").get("f" + i, two) as any).id); }
  for (const one of lots) await flagIt(one, "m", sexual);
  assert.deepEqual(await Promise.all(lots.map(one => seen(one))), [false, false, false, false, false, true]);
  close();
});

test("bad pictures hide a program until a moderator looks", async () => {
  // the first letters after the start say what the pretend AI answers
  const { call, db, close, address } = await start(), jobs: Promise<unknown>[] = [], asked: string[] = [];
  let down = false, gate: Promise<unknown> | undefined;
  usePictures(async (_model, input: any) => {
    await gate;
    const url = input.messages[1].content[0].image_url.url as string;
    asked.push(url);
    if (down) throw new Error("The AI is down");
    if (url.includes("BROKEN")) throw new Error("AiError: 8006: Invalid data for image");
    return { choices: [{ message: { content: url.includes("SEXUAL") ? "SEXUAL" : url.includes("REFUSE") ? "I can't help with that." : url.includes("GORE") ? "gore" : "Fine." } }] };
  }, work => { jobs.push(work); });
  const done = async () => { await Promise.all(jobs.splice(0)); };
  try {
    db.exec("INSERT INTO people (id, name) VALUES ('m', 'mod'); INSERT INTO moderators (person) VALUES ('m')");
    const pic = (word: string) => "/9j/" + word.padEnd(200, "A"), inCode = (...words: string[]) => ({ "index.html": words.map(w => `<img src="data:image/png;base64,iVBORw0KGgo${w.padEnd(200, "A")}">`).join("") });
    const make = async (thumb: string, files: object = { "index.html": "hi" }) => (await call("POST", "/", "a", { name: "Rocket", files, thumb })).data.id as string;
    const seen = async (id: string, who = "") => { const { status, data } = await call("GET", "/" + id, who); return status === 200 ? data.img ? "all" : "no picture" : "hidden"; };
    const row = (id: string) => ({ ...db.prepare("SELECT private, held, unchecked > 0 AS waiting FROM programs WHERE id = ?").get(id) as any });

    const timer = () => checkRest(fakeD1(db), Date.now() + 120000), save = async (id: string, thumb: string, files: object) => call("PUT", `/${id}/files`, "a", { base: (await call("GET", "/" + id, "a")).data.updated, files, thumb });

    // a new program gets checked right away, and its thumbnail waits for that
    let answer = () => {};
    gate = new Promise<void>(r => { answer = r; });
    const good = await make(pic("GOOD"));
    assert.deepEqual([(await call("GET", `/${good}/thumb`).catch(() => ({ status: 0 }))).status === 200, await seen(good)], [false, "no picture"]);
    answer();
    await done();
    assert.equal(await seen(good), "all");

    // saving a lot is one check, and the old thumbnail stays up until then
    asked.length = 0;
    const first = (await call("GET", "/" + good)).data.img;
    for (let i = 0; i < 10; i++) await save(good, pic("SAVE" + i), { "index.html": "save " + i });
    await done();
    assert.deepEqual([asked.length, (await call("GET", "/" + good)).data.img, row(good).waiting], [0, first, 1]);
    await timer();
    assert.deepEqual([asked.map(a => a.slice(23, 32)), (await call("GET", "/" + good)).data.img === first, row(good).waiting], [["/9j/SAVE9"], false, 0]);
    // a profile and a team show the new one while it waits. Nowhere else does, and it's still one check
    const at = async (url: string) => (await call("GET", url)).data;
    const look = async (url: string) => { const r = await fetch(`http://127.0.0.1:${address().port}${url.replace("/api/programs", "")}`); return r.ok ? Buffer.from(await r.arrayBuffer()).toString("base64").slice(4, 10) + (r.headers.get("cache-control") === "no-store" ? " not kept" : "") : r.status; };
    const shown = await make(pic("GOOD"));
    await done();
    const old = (await at("/" + shown)).img;
    asked.length = 0;
    await save(shown, pic("SHOWN1"), { "index.html": "1" });
    assert.equal(await look(`/${shown}/thumb?new`), "GOODAA not kept"); // it isn't on one yet
    db.prepare("UPDATE people SET banner = ? WHERE id = 'a'").run(shown);
    db.prepare("INSERT INTO teams (id, name, created, picture) VALUES (99, 'Shown', 1, ?)").run(shown);
    const banner = (await at("/people/orbitkid")).who.banner, team = (await at("/teams/Shown")).img;
    assert.match(banner, /thumb\?new=\d+$/);
    assert.deepEqual([team, (await at("/" + shown)).img, asked.length], [banner, old, 0]);
    assert.deepEqual([await look(banner), await look(old)], ["SHOWN1 not kept", "GOODAA"]);
    // saving again and again can't put it off
    for (let i = 2; i < 5; i++) await save(shown, pic("SHOWN" + i), { "index.html": String(i) });
    await done();
    assert.equal(asked.length, 0);
    await checkRest(fakeD1(db));
    assert.deepEqual([asked.map(a => a.slice(23, 34)).filter(a => a.includes("SHOWN")), (await at("/people/orbitkid")).who.banner], [["/9j/SHOWN4A"], (await at("/" + shown)).img]);
    // a bad one goes away once the check sees it
    await save(shown, pic("SEXUALSHOWN"), { "index.html": "5" });
    await checkRest(fakeD1(db));
    assert.deepEqual([await seen(shown), (await at("/people/orbitkid")).who.banner], ["hidden", ""]);
    assert.notEqual(await look(`/${shown}/thumb?new`), "SEXUAL not kept");
    db.exec("UPDATE people SET banner = NULL; DELETE FROM teams WHERE id = 99; DELETE FROM reports; DELETE FROM evidence");
    db.prepare("DELETE FROM programs WHERE id = ?").run(shown);
    // but a new picture in the code doesn't wait, and only that gets checked
    const swapped = await make(pic("GOOD"));
    await done();
    asked.length = 0;
    await save(swapped, pic("NEWTHUMB"), inCode("OKAY"));
    await done();
    assert.deepEqual([asked.length, row(swapped).waiting], [1, 1]);
    await save(swapped, pic("NEWTHUMB"), inCode("OKAY", "SEXUALFOUR"));
    await done();
    assert.deepEqual([asked.length, await seen(swapped)], [2, "hidden"]);
    db.prepare("DELETE FROM programs WHERE id = ?").run(swapped);
    db.exec("DELETE FROM reports");
    assert.equal(db.prepare("SELECT count(*) AS n FROM blobs WHERE id IN (SELECT id FROM unused)").get()!.n, 0); // nothing left behind

    // bad ones, and when it won't answer
    const [bad, refused, gore] = [await make(pic("SEXUAL")), await make(pic("REFUSE")), await make(pic("GORE"))];
    await done();
    assert.deepEqual([await seen(bad), await seen(refused), await seen(gore), await seen(bad, "a")], ["hidden", "hidden", "hidden", "no picture"]);
    assert.notEqual((await call("GET", `/${bad}/thumb`).catch(() => ({ status: 0 }))).status, 200);
    const list = (await call("GET", "/reports", "m")).data;
    assert.deepEqual(list.map((r: any) => [r.count, r.pictures, r.said[0].reason]).sort(), [[1, 1, "Not appropriate"], [1, 1, "Sexual content or a child in danger"], [1, 1, "Sexual content or a child in danger"]]);
    assert.ok(db.prepare("SELECT 1 FROM evidence WHERE target = ?").get(bad));

    // ones inside the code, and moderators see which. The same one never gets checked twice
    asked.length = 0;
    const inside = await make(pic("GOOD"), inCode("FINEONE", "SEXUAL", "BROKEN"));
    await done();
    assert.deepEqual([await seen(inside), asked.length], ["hidden", 3]);
    const pictures = await call("GET", `/reports/program/${inside}/pictures`, "m");
    assert.deepEqual(pictures.data.map((p: string) => p.slice(0, 48)), ["data:image/jpeg;base64,/9j/GOODAAAAAAAAAAAAAAAAA", "data:image/png;base64,iVBORw0KGgoSEXUALAAAAAAAAA"]);
    assert.deepEqual([(await call("GET", `/reports/program/${inside}/pictures`, "a")).status, (await call("GET", `/reports/program/${good}/pictures`, "m")).status], [403, 409]);

    // keeping it is about what the moderator saw, not something swapped in after
    const { updated } = (await call("GET", "/" + inside, "a")).data;
    await call("PUT", `/${inside}/files`, "a", { base: updated, files: inCode("SEXUAL", "SEXUALTWO") });
    await call("POST", `/reports/program/${inside}`, "m", {});
    await done();
    assert.equal(await seen(inside), "hidden");
    await call("POST", `/reports/program/${inside}`, "m", {});
    await done();
    assert.deepEqual([await seen(inside), row(inside)], ["all", { private: 0, held: 0, waiting: 0 }]);
    assert.deepEqual([db.prepare("SELECT count(*) AS n FROM evidence WHERE target = ?").get(inside)!.n], [0]);

    // private ones wait until they're public, and still show their developers a thumbnail
    db.exec("UPDATE people SET paid = 9e15 WHERE id = 'a'");
    asked.length = 0;
    const own = (await call("POST", "/", "a", { name: "Mine", files: inCode("SEXUALTHREE"), thumb: pic("OWN"), private: true })).data.id;
    await done();
    assert.deepEqual([asked.length, await seen(own, "a")], [0, "all"]);
    await call("PATCH", "/" + own, "a", { private: false });
    await done();
    assert.equal(await seen(own), "hidden");

    // if the AI is down, the picture stays hidden and the timer tries again
    down = true;
    const quiet = console.error; console.error = () => {};
    const later = await make(pic("LATER"));
    await done();
    console.error = quiet;
    assert.deepEqual([await seen(later), row(later).waiting], ["no picture", 1]);
    down = false;
    await checkRest(fakeD1(db));
    assert.equal(row(later).waiting, 1); // it was just saved, so that check might still be going
    await timer();
    assert.equal(await seen(later), "all");

    // more than it does at once
    const many = await make(pic("GOOD"), inCode(...Array.from({ length: 45 }, (_, i) => "N" + i)));
    await done();
    for (let i = 0; i < 2; i++) { assert.equal(row(many).waiting, 1); await timer(); }
    assert.equal(row(many).waiting, 0);
  } finally { usePictures(undefined, () => {}); close(); }
});

test("new accounts wait to comment and post, unless a moderator approves them", async () => {
  const { call, db, close } = await start();
  const now = Date.now(), day = 86400000;
  db.exec("INSERT INTO people (id, name) VALUES ('m', 'mod'), ('n', 'newbie'); INSERT INTO moderators (person) VALUES ('m')");
  const joined = (when: number, approved = 0) => db.prepare("UPDATE people SET joined = ?, approved = ? WHERE id = 'n'").run(when, approved);
  const program = (await call("POST", "/", "a", { name: "x", files })).data.id, post = (await call("POST", "/posts", "a", { text: "hi" })).data.id;
  const tries = async () => (await Promise.all([`/${program}/comments`, `/posts/${post}/comments`, "/lessons/making-a-game.setup/comments", "/posts"].map(path => call("POST", path, "n", { text: "hello" })))).map(r => r.status);
  const wait = async () => (await call("GET", "/me", "n")).data.talksAt, list = async () => (await call("GET", "/new-people", "m")).data.map((p: any) => p.name);

  joined(now - 3 * day + 60000);
  assert.deepEqual([await tries(), await wait(), await list()], [[403, 403, 403, 403], now + 60000, ["newbie"]]);
  assert.equal((await call("POST", "/", "n", { name: "mine", files })).status, 201); // programs don't wait
  joined(now - 3 * day);
  assert.deepEqual([await tries(), await wait(), await list()], [[201, 201, 201, 201], null, []]);

  joined(now);
  assert.deepEqual([(await call("POST", "/new-people/n", "n")).status, (await call("GET", "/new-people", "n")).status, (await tries())[0]], [403, 403, 403]);
  assert.deepEqual([(await call("POST", "/new-people/n", "m")).status, (await call("POST", "/new-people/n", "m")).status], [200, 409]);
  assert.deepEqual([await tries(), await wait(), await list()], [[201, 201, 201, 201], null, []]);
  joined(now);
  db.exec("INSERT INTO suspensions (person, created) VALUES ('n', 0)");
  assert.deepEqual(await list(), []);
  close();
});

test("thumbnails go through the scanner, and blocked ones don't show", async () => {
  const real = globalThis.fetch, saved: string[] = [], asked: string[] = [], hash = Buffer.from([251, 255]).toString("base64"), data = Buffer.from("x"), waiting: Promise<unknown>[] = [];
  let status = 404;
  assert.equal(await scan(hash, data), true); // off
  usePictures(undefined, work => { waiting.push(work); });
  useScanner({ bucket: { put: async (name: string) => { saved.push(name); } } as any, url: "https://thumbs/" });
  globalThis.fetch = async url => { asked.push(String(url)); if (!status) throw new Error("down"); return new Response("", { status }); };
  const log = console.error;
  console.error = () => {};
  try {
    assert.equal(await scan(hash, data), true);
    await Promise.all(waiting);
    assert.deepEqual([saved, asked], [["-_8.jpg"], ["https://thumbs/-_8.jpg", "https://thumbs/-_8.jpg?new"]]);
    const said = [];
    for (status of [200, 451, 403, 500, 429, 0]) said.push(await scan(hash, data));
    assert.deepEqual([said, saved.length], [[true, false, false, true, true, true], 1]);
  } finally { globalThis.fetch = real; console.error = log; useScanner(undefined); usePictures(undefined, () => {}); }
});

test("bad words get starred in text and refused in names", async () => {
  const { call, close } = await start(), [bad, fancy] = ["c2gxdA==", "8J2TvPCdk7HwnZOy8J2TvQ=="].map(w => Buffer.from(w, "base64").toString());
  assert.equal((await call("POST", "/", "a", { name: `My ${fancy} game`, files })).status, 400);
  const { id } = (await call("POST", "/", "a", { name: "Dang Good Game", files })).data;
  assert.equal((await call("PATCH", "/" + id, "a", { name: bad })).status, 400);
  const made = (await call("POST", `/${id}/comments`, "b", { text: `holy ${bad}, dang` })).data;
  assert.equal(made.text, "holy ∗∗∗∗, dang");
  assert.equal((await call("PATCH", `/${id}/comments/${made.id}`, "b", { text: `well ${bad}` })).data.text, "well ∗∗∗∗");
  assert.equal((await call("GET", `/${id}/comments`)).data[0].text, "well ∗∗∗∗");
  const post = (await call("POST", "/posts", "a", { text: `${bad} it` })).data;
  assert.equal(post.text, "∗∗∗∗ it");
  close();
});

test("votes from new people don't count yet", async () => {
  const { call, db, close } = await start();
  const id = (await call("POST", "/", "a", { name: "Dodge", files: { "main.js": "1" } })).data.id, post = (await call("POST", "/posts", "a", { text: "hi" })).data.id, comment = (await call("POST", `/posts/${post}/comments`, "a", { text: "hey" })).data.id;
  db.exec("UPDATE people SET approved = 0 WHERE id IN ('b', 'c')");
  assert.deepEqual([(await call("PUT", `/${id}/like`, "b")).status, (await call("PATCH", `/posts/${post}/comments/${comment}`, "b", { vote: 1 })).status, (await call("PATCH", `/posts/${post}`, "b", { vote: 1 })).status], [200, 200, 200]);
  const seen = async (who: string) => [(await call("GET", "/?sort=trending", who)).data.programs[0].likes, (await call("GET", "/" + id, who)).data.likes,
    (await call("GET", "/posts?by=orbitkid", who)).data.find((p: any) => p.id === post).up, (await call("GET", `/posts/${post}/comments`, who)).data.find((c: any) => c.id === comment).up];
  assert.deepEqual([await seen("a"), await seen("c"), (await call("GET", "/" + id, "b")).data.likes], [[1, 1, 0, 0], [1, 1, 0, 0], 2]); // you still see your own
  db.exec("UPDATE people SET joined = joined - 259201000 WHERE id = 'b'");
  assert.deepEqual(await seen("a"), [2, 2, 1, 1]);
  close();
});

test("a moderator can block someone's connection from making accounts", async () => {
  const { call, db, close } = await start();
  db.exec(`INSERT INTO moderators (person) VALUES ('c'); INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('a', '', 'a@x', 1, 0, 0);
    INSERT INTO "session" (id, expiresAt, token, createdAt, updatedAt, ipAddress, userId) VALUES ('1', 9e15, 'x', '2026-01-01', 0, '203.0.113.1', 'a'), ('2', 9e15, 'y', '2026-02-01', 0, '203.0.113.2', 'a')`);
  await call("POST", "/people/orbitkid/report", "b", { reason: "Spam" });
  await call("POST", "/people/mossy/report", "a", { reason: "Spam" });
  const act = (who: string, body: object) => (db.exec("UPDATE reports SET closed = NULL"), call("POST", `/reports/person/${who === "orbitkid" ? "a" : "b"}`, "c", body));
  const blocked = () => (db.prepare("SELECT network, person, until FROM blocked_networks").all() as any[]).map(b => [b.network, b.person, Math.round((b.until - Date.now()) / 86400000)]);
  assert.equal((await act("orbitkid", { block: true })).status, 400); // only along with a suspension
  assert.deepEqual([(await act("orbitkid", { suspend: 7 })).data, blocked()], [{ waiting: false }, []]); // only if they ask
  assert.deepEqual([(await act("orbitkid", { suspend: 1, block: true })).data.blocked, blocked()], [true, [["203.0.113.2", "a", 30]]]);
  assert.deepEqual([(await act("orbitkid", { suspend: 0, block: true })).data.blocked, blocked()], [true, [["203.0.113.2", "a", 30]]]);
  assert.ok((await call("GET", "/suspensions", "c")).data[0].blocked > Date.now());
  assert.equal((await act("mossy", { suspend: 1, block: true })).data.blocked, false); // never signed in
  await call("POST", "/suspensions/a", "c", { action: "lift", yes: true });
  assert.deepEqual(blocked(), []);
  close();
});

test("saying someone's name tells them once", async () => {
  const { call, db, close } = await start();
  const program = (await call("POST", "/", "a", { name: "x", files })).data.id, at = `/${program}/comments`;
  const notes = async (who: string) => (await call("GET", "/notifications", who)).data.map((n: any) => `${n.name} ${n.kind} ${n.text}`);
  const say = async (who: string, text: string, parent?: number) => (await call("POST", at, who, { text, parent })).data.id;
  const clear = () => db.exec("DELETE FROM comments; DELETE FROM posts");

  const top = await say("b", "hi @NewPerson and @newperson, @nobody");
  assert.deepEqual([await notes("c"), await notes("b")], [["mossy mention hi @NewPerson and @newperson, @nobody"], []]);
  const reply = await say("c", "yes @mossy", top);
  assert.deepEqual(await notes("b"), ["newperson mention yes @mossy"]); // a reply too, but only in there once
  assert.equal((await call("GET", "/me", "b")).data.unread, 1);
  await call("PUT", "/me/notes", "b", { off: ["mention"] });
  assert.deepEqual(await notes("b"), ["newperson reply yes @mossy"]);
  await call("PUT", "/me/notes", "b", { off: [] });
  await say("b", "me, @mossy");
  assert.equal((await notes("b")).length, 1);

  // muted threads and blocks
  await call("PATCH", `${at}/${top}`, "b", { muted: true });
  assert.deepEqual(await notes("b"), []);
  await call("PATCH", `${at}/${top}`, "b", { muted: false });
  await call("PUT", "/people/newperson/block", "b", {});
  assert.deepEqual(await notes("b"), []);
  await call("DELETE", "/people/newperson/block", "b");

  await call("DELETE", `${at}/${reply}`, "c");
  assert.deepEqual(await notes("b"), []);
  await call("DELETE", `${at}/${top}`, "b");
  assert.deepEqual(await notes("c"), []);

  // edits only tell the new names, and take away the ones that are gone
  clear();
  const post = (await call("POST", "/posts", "a", { text: "look @mossy" })).data.id;
  assert.deepEqual([await notes("b"), await notes("c")], [["orbitkid mention look @mossy"], []]);
  await call("POST", "/notifications/seen", "b", {});
  await call("PATCH", `/posts/${post}`, "a", { text: "look @mossy @newperson" });
  assert.deepEqual([(await call("GET", "/me", "b")).data.unread, await notes("c")], [0, ["orbitkid mention look @mossy @newperson"]]);
  await call("PATCH", `/posts/${post}`, "a", { text: "look @newperson" });
  assert.deepEqual([(await notes("b")).length, (await notes("c")).length], [0, 1]);
  await call("PATCH", `/posts/${post}`, "c", { muted: true });
  assert.deepEqual(await notes("c"), []);
  await call("PATCH", `/posts/${post}`, "c", { muted: false });
  await call("DELETE", `/posts/${post}`, "a");
  assert.deepEqual(await notes("c"), []);
  const edited = await say("a", "hi");
  await call("PATCH", `${at}/${edited}`, "a", { text: "hi @newperson" });
  assert.deepEqual(await notes("c"), ["orbitkid mention hi @newperson"]);

  clear();
  await say("a", "`@mossy` https://a.com/@mossy x@mossy\n```\n@mossy\n```");
  assert.equal(db.prepare("SELECT count(*) AS n FROM mentions").get()!.n, 0);
  const many = Array.from({ length: 12 }, (_, i) => "many" + i);
  for (const name of many) db.prepare("INSERT INTO people (id, name) VALUES (?1, ?1)").run(name);
  await say("a", many.map(name => "@" + name).join(" "));
  assert.equal(db.prepare("SELECT count(*) AS n FROM mentions").get()!.n, 10);
  close();
});

test("the names that get told are the ones that turn into links", () => {
  for (const [text, names] of Object.entries({
    "hi @mossy!": ["mossy"], "@Mossy @mossy's (@orbitkid)": ["mossy", "orbitkid"], "**@mossy** ||@kid|| ~~@fox~~": ["mossy", "kid", "fox"], "@mossy_ @fox-@kid": ["mossy", "fox", "kid"], "> @mossy": ["mossy"], "https://a.com @mossy": ["mossy"], "`@mossy": ["mossy"], "é@mossy": ["mossy"],
    "@a me@mossy _@mossy": [], "`@mossy`": [], "```js\n@mossy\n```": [], "```\n@mossy": [], "https://a.com/@mossy": [], "\\@mossy": [], "``a ` @mossy``": [], "~~~\n@mossy\n~~~": [], "HTTPS://a.com/@mossy": [], "(https://a.com)@mossy": ["mossy"], "a ``` @mossy": ["mossy"],
  })) assert.deepEqual([namesIn(text), [...new Set([...format(text).matchAll(/class="name" href="[^"]*">@([^<]+)/g)].map(m => m[1]!.toLowerCase()))]], [names, names], text);
});

test("a team gets a new leader when they say yes", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO people (id, name) VALUES ('d', 'outsider')");
  await call("POST", "/teams", "a", { name: "Rockets" });
  db.exec("INSERT INTO team_members (team, person, role) VALUES (1, 'b', 'captain'), (1, 'c', 'member')");
  const offer = async (who: string, name: string) => (await call("PUT", "/teams/Rockets/leader", who, { name })).status;
  const join = async (who: string) => (await call("POST", "/teams/Rockets/join", who, {})).status;
  const take = async (who: string, name: string) => (await call("DELETE", "/teams/Rockets/invites/" + name, who)).status;
  const team = async (who = "a") => (await call("GET", "/teams/Rockets", who)).data;
  const offered = async (who = "a") => (await team(who)).members.filter((m: any) => m.offered).map((m: any) => m.name);
  const roles = async () => (await team()).members.map((m: any) => `${m.name} ${m.role}`);
  const before = ["orbitkid leader", "mossy captain", "newperson member"];

  assert.deepEqual([await offer("", "mossy"), await offer("b", "mossy"), await offer("a", "orbitkid"), await offer("a", "outsider"), await join("c")], [403, 403, 403, 403, 409]);
  // one at a time, and it isn't a regular invite
  assert.deepEqual([await offer("a", "mossy"), await offer("a", "newperson"), await offered(), await offered("b"), await join("b")], [200, 200, ["newperson"], [], 409]);
  assert.deepEqual([(await call("GET", "/teams", "c")).data.invites, (await team()).invites, (await team("c")).invited], [[], [], true]);
  assert.deepEqual((await call("GET", "/notifications", "c")).data.map((n: any) => [n.kind, n.name, n.team]), [["team-lead", "orbitkid", "Rockets"]]);
  assert.deepEqual([await take("c", "newperson"), await join("c"), await offer("a", "newperson"), await take("a", "newperson"), await join("c"), await roles()], [200, 409, 200, 200, 409, before]);

  // it goes away if they leave, so it's not an invite back in
  await offer("a", "newperson");
  assert.equal((await call("DELETE", "/teams/Rockets/members/newperson", "c")).status, 200);
  assert.deepEqual([(await call("GET", "/teams", "c")).data.invites, db.prepare("SELECT count(*) AS n FROM team_invites").get()!.n], [[], 0]);
  db.exec("INSERT INTO team_members (team, person) VALUES (1, 'c')");
  await call("PUT", "/people/orbitkid/block", "c", {});
  assert.equal(await offer("a", "newperson"), 403);
  await call("DELETE", "/people/orbitkid/block", "c");

  await offer("a", "newperson");
  assert.deepEqual([await join("c"), (await roles()).sort(), await join("c"), await offer("a", "mossy")], [200, ["mossy captain", "newperson leader", "orbitkid captain"], 409, 403]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM team_invites").get()!.n, 0);

  // up to 10 teams
  await offer("c", "mossy");
  for (let i = 0; i < 10; i++) db.exec(`INSERT INTO teams (name, bio) VALUES ('Team${i}', ''); INSERT INTO team_members (team, person, role) SELECT id, 'b', 'leader' FROM teams WHERE name = 'Team${i}'`);
  assert.equal(await join("b"), 403);
  close();
});

test("a team keeps going when its leader's account is deleted", async () => {
  const { call, db, close } = await start();
  await call("POST", "/teams", "a", { name: "Rockets" });
  db.exec("INSERT INTO people (id, name) VALUES ('d', 'last'); INSERT INTO team_members (team, person, role, joined) VALUES (1, 'b', 'member', 1), (1, 'c', 'captain', 3), (1, 'd', 'captain', 2)");
  const without = (who: string) => {
    db.prepare("DELETE FROM people WHERE id = ?").run(who);
    return db.prepare("SELECT person, role FROM team_members ORDER BY person").all().map((m: any) => `${m.person} ${m.role}`);
  };
  assert.deepEqual(without("a"), ["b member", "c captain", "d leader"]);
  assert.deepEqual(without("d"), ["b member", "c leader"]);
  db.exec("INSERT INTO people (id, name) VALUES ('e', 'newer'); INSERT INTO team_members (team, person, joined) VALUES (1, 'e', 2)");
  assert.deepEqual(without("c"), ["b leader", "e member"]);

  // deleting it still takes everyone
  assert.equal((await call("DELETE", "/teams/Rockets", "b")).status, 200);
  assert.deepEqual(db.prepare("SELECT (SELECT count(*) FROM teams) AS teams, (SELECT count(*) FROM team_members) AS members").all().map(r => ({ ...r })), [{ teams: 0, members: 0 }]);
  await call("POST", "/teams", "b", { name: "Alone" });
  without("b");
  assert.equal(db.prepare("SELECT count(*) AS n FROM teams").get()!.n, 0);
  close();
});

test("search finds teams too", async () => {
  const { call, close } = await start();
  await call("POST", "/teams", "a", { name: "MossFans", bio: "green" });
  const find = async (q: string) => (await call("GET", "/people?q=" + q, "a")).data.map((p: any) => [p.name, p.team]);
  assert.deepEqual([await find("moss"), await find("MOSSFANS"), await find("moss&invite")], [[["mossy", 0], ["MossFans", 1]], [["MossFans", 1]], [["mossy", 0]]]);
  const { status, data } = await call("GET", "/people/mossfans");
  assert.deepEqual([status, data.team, (await call("GET", "/people/nothing")).data.team], [404, true, false]);
  close();
});

test("what people you follow did is in News", async () => {
  const { call, db, close } = await start();
  db.exec("INSERT INTO people (id, name) VALUES ('d', 'fourth')");
  const look = async (who = "a") => (await call("GET", "/posts/activity", who)).data.map((x: any) => [x.kind, x.by, x.name ?? x.person ?? x.team].join(" ")).sort();
  const { id } = (await call("POST", "/", "b", { name: "Pong", files })).data;
  const fork = (await call("POST", `/${id}/fork`, "b", {})).data.id;
  await call("PATCH", "/" + fork, "b", { name: "Pong 2" });
  const secret = (await call("POST", "/", "b", { name: "Secret", files })).data.id;
  await call("PUT", "/people/newperson/follow", "b", { level: 1 });
  await call("PUT", "/people/orbitkid/follow", "b", { level: 1 }); // the bell has that one
  await call("POST", "/teams", "b", { name: "Rockets" });
  await call("POST", "/teams", "d", { name: "Others" });
  const theirs = (await call("POST", "/", "d", { name: "Snake", files })).data.id;
  await call("POST", "/teams/Others/programs", "d", { ids: [theirs] });
  db.exec(`UPDATE programs SET private = 1 WHERE id = '${secret}'`);
  assert.deepEqual([await look(), await look("")], [[], []]);

  await call("PUT", "/people/mossy/follow", "a", { level: 1 });
  const mossy = ["follow mossy newperson", "fork mossy Pong 2", "program mossy Pong", "team mossy Rockets"];
  assert.deepEqual(await look(), mossy);
  await call("PUT", "/teams/Others/follow", "a", {});
  assert.deepEqual([await look(), await look("")], [[...mossy, "team-program fourth Snake"].sort(), []]);
  db.exec(`UPDATE programs SET private = 1 WHERE id = '${theirs}'`);
  assert.deepEqual(await look(), mossy);
  db.exec(`UPDATE programs SET private = 0 WHERE id = '${theirs}'`);

  const off = async (kinds: unknown, who = "a") => (await call("PUT", "/me/news", who, { off: kinds })).status;
  assert.deepEqual([await off(["comment"]), await off("fork"), await off([], ""), await off(["fork", "team", "team-program"]), await look(), (await call("GET", "/me", "a")).data.newsOff], [400, 400, 401, 200, ["follow mossy newperson", "program mossy Pong"], '["fork","team","team-program"]']);
  await off([]);
  await call("PUT", "/people/fourth/block", "a", {});
  await call("PUT", "/people/newperson/block", "a", {});
  assert.deepEqual(await look(), mossy.slice(1));
  db.exec("UPDATE programs SET created = created - 31 * 86400000");
  assert.deepEqual(await look(), ["team mossy Rockets"]);
  close();
});

test("only a banner's collaborators can redraw it", async () => {
  const { call, db, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "x", files })).data, thumb = "/9j/" + "A".repeat(400);
  const put = async (who: string, body: object = { thumb }) => (await call("PUT", `/${id}/thumb`, who, body)).status, now = () => db.prepare("SELECT updated, thumb FROM programs WHERE id = ?").get(id)!;
  assert.equal(await put("a"), 403); // nobody's banner yet
  db.exec(`UPDATE people SET banner = '${id}' WHERE id = 'b'`);
  const was = now();
  assert.deepEqual([await put(""), await put("b"), await put("a", {}), await put("a", { thumb: "<svg>" }), await put("a")], [401, 403, 400, 400, 200]);
  assert.ok(now().thumb && now().updated === was.updated);
  assert.equal((await call("GET", "/" + id, "a")).data.banner, 1);
  close();
});

test("only moderators get the moderator effect", async () => {
  const { call, db, close } = await start();
  db.exec("UPDATE people SET paid = 9e15");
  const put = async (effect: string) => (await call("PUT", "/me", "a", { effect })).status, shown = async () => (await call("GET", "/people/orbitkid")).data.who.effect;
  assert.deepEqual([await put("#d8323f #ff8a93 mod"), await put("#d8323f #ff8a93 mod")], [403, 403]);
  db.exec("INSERT INTO moderators (person) VALUES ('a')");
  assert.deepEqual([await put("#d8323f #ff8a93 mod"), await shown()], [200, "#d8323f #ff8a93 mod"]);
  db.exec(`UPDATE "user" SET twoFactorEnabled = 0`);
  assert.deepEqual([await put("#d8323f #ff8a93 mod"), await shown()], [403, ""]);
  db.exec(`UPDATE "user" SET twoFactorEnabled = 1`);
  assert.equal(await shown(), "#d8323f #ff8a93 mod");
  db.exec("DELETE FROM moderators");
  assert.deepEqual([await shown(), await put("rainbow"), await shown()], ["", 200, "rainbow"]);
  close();
});

test("a fork gets the original's changes", async () => {
  const { call, db, close } = await start();
  const { id, updated } = (await call("POST", "/", "a", { name: "Pong", files: { a: "1", b: "1" } })).data;
  const made = (await call("POST", `/${id}/fork`, "b", {})).data, fork = made.id;
  const get = async (which: string, who = "b") => (await call("GET", "/" + which, who)).data, behind = async () => !!(await get(fork)).behind;
  const save = async (which: string, who: string, files: object, more = {}) => call("PUT", `/${which}/files`, who, { base: (await get(which, who)).updated, files, ...more });
  const original = async (who = "b") => call("GET", `/${fork}/original`, who);
  assert.equal(await behind(), false);
  await save(fork, "b", { a: "1", b: "mine" });
  await call("PATCH", "/" + id, "a", { name: "Pong!" });
  assert.equal(await behind(), false); // only its code counts
  const n = (await call("POST", `/${fork}/suggest`, "b", { note: "b" })).data.id;

  await save(fork, "b", { a: "1", b: "not sent yet" });

  await save(id, "a", { a: "2", b: "1" });
  assert.deepEqual([await behind(), (await original("a")).status, (await original("")).status], [true, 403, 403]);
  const old = (await original()).data;
  assert.deepEqual([old.base, old.files], [{ a: "1", b: "1" }, { a: "2", b: "1" }]);
  await save(id, "a", { a: "3", b: "1" });
  const both = { a: "3", b: "mine" };
  assert.deepEqual([(await save(fork, "b", both, { original: old.updated })).status, await behind(), (await get(fork)).files.a], [409, true, "1"]);

  const suggestion = async () => (await call("GET", `/${id}/suggestions/${n}`, "a")).data, sent = await suggestion();
  assert.equal((await save(fork, "b", { a: "3", b: "not sent yet" }, { original: (await original()).data.updated })).status, 200);
  const now = await suggestion();
  assert.deepEqual([await behind(), (await get(fork)).files, (await original()).data.base, now.base, now.files, now.updated > sent.updated], [false, { a: "3", b: "not sent yet" }, { a: "3", b: "1" }, { a: "3", b: "1" }, both, true]);
  // accepting it can't undo what the original changed
  const map = (files: object) => new Map<string, string>(Object.entries(files)), merged = Object.fromEntries(merge(map(now.base), map({ a: "3", b: "1" }), map(now.files), "now").files);
  assert.deepEqual([(await save(id, "a", merged, { suggestion: n, seen: sent.updated })).status, (await save(id, "a", merged, { suggestion: n, seen: now.updated })).status], [409, 200]);
  assert.deepEqual([(await get(id)).files, await behind()], [both, false]);

  // the original ended up with the same code, so there's nothing to change but it's still caught up
  await save(id, "a", { a: "4", b: "mine" });
  await save(fork, "b", { a: "4", b: "mine" });
  assert.equal(await behind(), true);
  assert.deepEqual([(await save(fork, "b", { a: "4", b: "mine" }, { original: (await original()).data.updated })).status, await behind()], [200, false]);

  await save(id, "a", { a: "5", b: "mine" });
  const last = (await original()).data.updated;
  db.exec(`UPDATE programs SET private = 1 WHERE id = '${id}'`);
  assert.deepEqual([(await original()).status, await behind(), (await save(fork, "b", both, { original: last })).status], [404, false, 409]);
  assert.ok(updated < last);
  close();
});

test("programs by type, the ones you like, and what you hid", async () => {
  const { call, db, close } = await start();
  const page = (await call("POST", "/", "a", { name: "Page", files })).data.id, py = (await call("POST", "/", "a", { name: "Snake", files: { ".main": "main.py", "main.py": "1" } })).data.id;
  const types = Object.fromEntries((await call("GET", "/")).data.programs.map((p: any) => [p.name, p.type]));
  const list = async (type: string) => (await call("GET", "/?type=" + type)).data.programs.map((p: any) => p.name);
  assert.deepEqual([types.Page, await list("webpage"), await list(types.Snake), await list("nope"), (await list("")).length], [null, ["Page"], ["Snake"], [], 2]);

  const liked = async (who: string) => (await call("GET", "/liked", who)).data.map((p: any) => p.name);
  for (const id of [page, py]) await call("PUT", `/${id}/like`, "b", {});
  db.exec(`UPDATE likes SET created = 1 WHERE program = '${py}'`);
  assert.deepEqual([await liked("b"), await liked("c"), await liked("")], [["Page", "Snake"], [], []]);
  db.exec(`UPDATE programs SET private = 1 WHERE id = '${page}'`);
  await call("DELETE", `/${py}/like`, "b");
  assert.deepEqual(await liked("b"), []);

  const post = (await call("POST", "/posts", "a", { text: "hi" })).data.id;
  await call("PATCH", `/posts/${post}`, "b", { hidden: true });
  await call("PUT", "/people/newperson/block", "b", {});
  const hidden = async (who: string) => { const { people, posts } = (await call("GET", "/me/hidden", who)).data; return [people.map((p: any) => p.name), posts.map((p: any) => [p.id, p.text, p.by])]; };
  assert.deepEqual([await hidden("b"), await hidden("c"), await hidden("")], [[["newperson"], [[post, "hi", "orbitkid"]]], [[], []], [[], []]]);
  await call("PATCH", `/posts/${post}`, "b", { hidden: false });
  await call("DELETE", "/people/newperson/block", "b");
  assert.deepEqual(await hidden("b"), [[], []]);
  close();
});

test("text has to have something you can see", async () => {
  const { call, close } = await start(), { id } = (await call("POST", "/", "a", { name: "P", files })).data;
  for (const blank of ["\0", "a\0b", "\u200b", " \u2060 "]) {
    assert.equal((await call("POST", "/", "b", { name: blank, files })).status, 400);
    assert.equal((await call("PATCH", `/${id}`, "a", { name: blank })).status, 400);
    assert.equal((await call("POST", `/${id}/comments`, "b", { text: blank })).status, 400);
    assert.equal((await call("POST", "/posts", "b", { text: blank })).status, 400);
  }
  for (const [name, by] of [["🚀", "b"], ["日本語", "c"]] as const) assert.equal((await call("POST", "/", by, { name, files })).status, 201);
  close();
});

test("an old leader's offer doesn't outlast them", async () => {
  const { call, db, close } = await start();
  await call("POST", "/teams", "a", { name: "crew", open: true });
  for (const who of ["b", "c"]) await call("POST", "/teams/crew/join", who, {});
  await call("PUT", "/teams/crew/members/mossy", "a", { role: "captain" });
  await call("PUT", "/teams/crew/leader", "a", { name: "newperson" });
  db.exec("DELETE FROM people WHERE id = 'a'");
  await call("POST", "/teams/crew/join", "c", {});
  const leader = async () => (await call("GET", "/teams/crew", "b")).data.members.find((m: any) => m.role === "leader").name;
  assert.equal(await leader(), "mossy");
  await call("PUT", "/teams/crew/leader", "b", { name: "newperson" });
  await call("POST", "/teams/crew/join", "c", {});
  assert.equal(await leader(), "newperson");
  close();
});

test("editing an @name out and back in doesn't tell them again", async () => {
  const { call, close } = await start();
  const { id } = (await call("POST", "/posts", "a", { text: "hi @mossy" })).data;
  const bell = async () => (await call("GET", "/notifications", "b")).data, unread = async () => (await call("GET", "/me", "b")).data.unread;
  assert.equal(await unread(), 1);
  await call("POST", "/notifications/seen", "b", {});
  const seen = await unread();
  await call("PATCH", `/posts/${id}`, "a", { text: "hi" });
  assert.ok(!JSON.stringify(await bell()).includes("mention"));
  await call("PATCH", `/posts/${id}`, "a", { text: "hi @mossy" });
  assert.ok(JSON.stringify(await bell()).includes("mention"));
  assert.equal(await unread(), seen);
  close();
});

test("changing why you reported something counts as today", async () => {
  const { call, db, close } = await start(), { id } = (await call("POST", "/", "a", { name: "P", files })).data;
  const report = (reason: string) => call("POST", `/${id}/report`, "b", { reason }), when = () => Number(db.prepare("SELECT created FROM reports").get()!.created);
  await report("Spam");
  db.exec("UPDATE reports SET created = 5");
  await report("Spam");
  assert.equal(when(), 5);
  await report("Not appropriate");
  assert.ok(when() > 5);
  close();
});

test("a new leader's edits keep the picture the old one picked", async () => {
  const { call, db, close } = await start(), { id } = (await call("POST", "/", "a", { name: "P", files })).data;
  db.prepare("UPDATE programs SET thumb = 1 WHERE id = ?").run(id);
  await call("POST", "/teams", "a", { name: "crew", open: true });
  await call("POST", "/teams/crew/join", "b", {});
  const edit = (who: string) => call("PATCH", "/teams/crew", who, { bio: "hi", picture: id }), has = () => db.prepare("SELECT picture FROM teams").get()!.picture;
  db.prepare("UPDATE teams SET picture = ?").run(id); // from when it could be the leader's own
  await edit("a");
  assert.equal(has(), id);
  await call("PUT", "/teams/crew/leader", "a", { name: "mossy" });
  await call("POST", "/teams/crew/join", "b", {});
  assert.equal((await edit("b")).status, 200);
  assert.equal(has(), id);
  close();
});

test("deleting from a folder that's only different by its capitals doesn't get in the way of saving", () => {
  const files = new Map([["index.html", ""], ["Foo/a.js", ""], ["foo/b.js", ""]]);
  assert.equal(filesError([...remove(files, "foo/b.js")]), undefined);
  assert.ok(remove(remove(files, "foo/b.js"), "Foo/a.js").has("Foo/")); // an empty folder still stays
});

test("comments and notifications poke the right tabs", async () => {
  const { call, close } = await start(), rang: string[] = [];
  useRooms(room => { rang.push(room); });
  const after = async (...about: Parameters<typeof call>) => { rang.length = 0; const { status, data } = await call(...about); assert.ok(status < 300, `${status} ${about[1]}`); return { data, rang: rang.toSorted() }; };
  const { id } = (await call("POST", "/", "a", { name: "x", files })).data, talk = "program " + id, at = `/${id}/comments`;
  const first = await after("POST", at, "b", { text: "hi" });
  assert.deepEqual(first.rang, ["person a", talk]);
  assert.deepEqual((await after("POST", at, "a", { text: "hey @newperson", parent: first.data.id })).rang, ["person b", "person c", talk]);
  assert.deepEqual((await after("POST", at, "a", { text: "my own" })).rang, [talk]);
  assert.deepEqual((await after("PATCH", `${at}/${first.data.id}`, "b", { text: "hello" })).rang, [talk]);
  assert.deepEqual((await after("PATCH", `${at}/${first.data.id}`, "c", { vote: 1 })).rang, []);
  assert.deepEqual((await after("DELETE", `${at}/${first.data.id}`, "b")).rang, [talk]);
  assert.deepEqual((await after("PUT", "/people/orbitkid/follow", "b", { level: 1 })).rang, ["person a"]);
  assert.deepEqual((await after("PUT", "/people/orbitkid/follow", "b", { level: 0 })).rang, []);
  assert.deepEqual((await after("POST", `/${id}/fork`, "c", {})).rang, ["person a"]);
  // which room you get
  assert.deepEqual([(await call("GET", at + "/live")).data.room, (await call("GET", "/notifications/live", "b")).data.room, (await call("GET", "/notifications/live")).status, (await call("GET", "/nope/comments/live")).status], [talk, "person b", 401, 404]);
  useRooms(() => {});
  close();
});

test("old nickname effects turn into two colors", () => {
  const db = new DatabaseSync(":memory:"), was = ["", "rainbow", "#abcdef", "fire", "ocean", "beta", "mod", "gold", "candy", "frost", "#c026ff glow", "#c026ff wave", "#c026ff lightning"];
  db.exec("CREATE TABLE people (effect TEXT)");
  for (const effect of was) db.prepare("INSERT INTO people VALUES (?)").run(effect);
  const sql = readFileSync(new URL("../migrations/0051_two_colors.sql", import.meta.url), "utf8"), now = () => db.prepare("SELECT effect FROM people").all().map(r => r.effect as string);
  db.exec(sql);
  const once = now();
  assert.ok(once.slice(1).every(isLook), once.join());
  assert.deepEqual([once.slice(0, 4), once.slice(-3)], [["", "rainbow", "#abcdef", "#ff3b1f #ffc21a glow"], ["#c026ff #c026ff glow", "#c026ff #c026ff flow", "#c026ff"]]);
  db.exec(sql);
  assert.deepEqual(now(), once);
});

test("moderating goes by who's really signed in, even if they switched", async () => {
  const { db, close } = await start(), d1 = fakeD1(db), as: Record<string, string> = {};
  db.exec(`INSERT INTO people (id, name) VALUES ('d', 'other'), ('e', 'runthisthing'), ('f', 'troll'); INSERT INTO moderators (person) VALUES ('a'), ('b'), ('e');
    INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('f', '', 'f@x', 1, 0, 0);
    INSERT INTO reports (kind, target, person, reason, created) VALUES ('person', 'f', 'd', 'mean', 0); INSERT INTO comments (id, author, lesson, text) VALUES (1, 'd', 'x', 'hi')`);
  const real = async (req: express.Request) => req.get("who") || undefined, userId = async (req: express.Request) => as[req.get("who")!] ?? await real(req);
  const setup = { site: "http://x", send: async () => {}, real };
  const server = express().use(express.json()).use("/lessons", comments(d1, userId, "lesson", async () => ["x"], real)).use("/programs", programs(d1, userId, 0, real)).use(people(d1, userId, setup), reports(d1, userId, real), usernames(d1, userId, setup, real)).listen(0);
  const call = async (method: string, path: string, who: string, body?: object) => {
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, { method, headers: { who, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json() as any };
  };
  const remove = (who: string) => call("POST", "/reports/person/f", who, { remove: "account" }), votes = () => db.prepare("SELECT person FROM votes ORDER BY person").all().map(v => v.person);
  // voting, switching and voting again is still one person
  assert.equal((await remove("a")).data.waiting, true);
  as.a = as.c = "e";
  assert.equal((await remove("a")).data.waiting, true);
  assert.deepEqual([votes(), db.prepare("SELECT DISTINCT person FROM notes").all().map(n => n.person)], [["a"], ["a"]]);
  // someone who isn't a moderator doesn't turn into one
  db.exec("INSERT INTO programs (id, owner, name, private) VALUES ('0123456789ab', 'd', 'x', 1); INSERT INTO reports (kind, target, person, reason, created) VALUES ('program', '0123456789ab', 'b', 'mean', 0)");
  const pin = async (who: string) => (await call("PATCH", "/lessons/x/comments/1", who, { pinned: true })).status;
  const all = async (who: string) => [(await call("GET", "/reports", who)).status, (await remove(who)).status, (await call("GET", "/usernames", who)).status, (await call("GET", "/programs/0123456789ab/forks", who)).status, await pin(who) < 300];
  assert.deepEqual(await all("c"), [403, 403, 403, 404, false]);
  assert.deepEqual(await all("a"), [200, 200, 200, 200, true]);
  const me = async (who: string) => { const { name, moderator, modLook, twoStep, reports } = (await call("GET", "/me", who)).data; return [name, moderator, !!modLook, !!twoStep, reports]; };
  assert.deepEqual([await me("a"), await me("c")], [["runthisthing", "orbitkid", true, true, 2], ["runthisthing", null, true, false, 0]]);
  // it's its own person when it's really signed in to
  assert.deepEqual([(await remove("e")).data.waiting, db.prepare("SELECT 1 FROM people WHERE id = 'f'").get()], [false, undefined]);
  server.close();
  close();
});

test("asking for help, and picking the answer", async () => {
  const { call, db, close } = await start();
  const { id } = (await call("POST", "/", "a", { name: "Stuck", files })).data, at = `/${id}/comments`, lesson = "/lessons/making-a-game.setup/comments";
  const say = (path: string, who: string, more = {}) => call("POST", path, who, { text: "why", help: true, ...more }), list = async (more = "", who = "") => (await call("GET", "/help-requests?" + more, who)).data.requests.map((r: any) => r.id);
  // only its collaborators on a program, anyone on a lesson, and nobody on a post, as a reply, or while their account's too new
  db.exec("INSERT INTO posts (id, author, text) VALUES (1, 'a', 'x')");
  const q = (await say(at, "a")).data.id, l = (await say(lesson, "c")).data.id;
  assert.deepEqual([(await say(at, "b")).status, (await say("/posts/1/comments", "a")).status, (await say(at, "a", { parent: q })).status, (await say(at, "")).status], [403, 400, 400, 401]);
  db.exec("INSERT INTO people (id, name) VALUES ('n', 'newbie'); UPDATE people SET approved = 0, joined = unixepoch() * 1000 WHERE id = 'n'");
  assert.equal((await say(lesson, "n")).status, 403);
  await call("POST", at, "a", { text: "just a comment" });
  // ones nobody answered come first, and your own reply doesn't count
  db.exec(`UPDATE comments SET created = 1 WHERE id = ${q}; UPDATE comments SET created = 2 WHERE id = ${l}`);
  assert.deepEqual(await list(), [l, q]);
  const mine = (await call("POST", lesson, "c", { text: "anyone?", parent: l })).data.id;
  assert.deepEqual(await list(), [l, q]);
  const reply = (await call("POST", lesson, "b", { text: "like this", parent: l })).data.id;
  assert.deepEqual([await list(), await list("type=webpage"), await list("type=pjs&courses=other,making-a-game")], [[q, l], [q], [l]]);
  // only who asked can pick, and only a reply to it
  const pick = async (who: string, answer: unknown) => (await call("PATCH", lesson + "/" + l, who, { answer })).status;
  assert.deepEqual([await pick("b", reply), await pick("c", q), await pick("c", l), await pick("c", "x'"), await pick("c", reply)], [403, 403, 403, 200, 200]);
  assert.deepEqual([await list(), await list("solved=1"), (await call("GET", lesson)).data.find((c: any) => c.id === l).answer], [[q], [l], reply]);
  const told = async (who: string) => (await call("GET", "/notifications", who)).data.filter((n: any) => n.kind === "answer").map((n: any) => [n.name, n.lesson, n.comment, n.text]);
  assert.deepEqual([await told("b"), await told("c")], [[["newperson", "making-a-game.setup", reply, "like this"]], []]);
  // it opens again if the answer goes away
  await call("DELETE", lesson + "/" + reply, "b");
  assert.deepEqual([await list(), await told("b")], [[l, q], []]);
  assert.deepEqual([await pick("c", mine), await list("solved=1"), await pick("c", null), await list("solved=1")], [200, [l], 200, []]);
  // blocked people, private programs and deleted ones aren't in it
  db.exec("INSERT INTO blocks (person, blocked) VALUES ('b', 'c')");
  assert.deepEqual([await list("", "b"), await list("", "a")], [[q], [l, q]]);
  db.exec(`UPDATE programs SET private = 1 WHERE id = '${id}'`);
  await call("DELETE", lesson + "/" + l, "c");
  assert.deepEqual(await list(), []);
  close();
});
