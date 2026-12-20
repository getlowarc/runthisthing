import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { getMigrations } from "better-auth/db/migration";
import { oldEnough } from "../src/age.ts";
import { terms } from "../src/terms.ts";
import { asHtml, asText } from "../src/server/email.ts";
import { makeAuth } from "../src/server/auth.ts";

const folder = new URL("../migrations/", import.meta.url);
const site = "http://localhost:5173";

// stands in for Cloudflare's bot check
let verdict: object = { success: true };
const asked: any[] = [], realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (!String(url instanceof Request ? url.url : url).startsWith("https://challenges.cloudflare.com/")) return realFetch(url, init);
  asked.push(JSON.parse(String(init?.body)));
  return Response.json(verdict);
};

function start(signUps = "open", at = site, botSecret: string | undefined = "shh") {
  const database = new DatabaseSync(":memory:");
  for (const file of readdirSync(folder).sort()) database.exec(readFileSync(new URL(file, folder), "utf8"));
  const mail: { to: string; subject: string; link: string }[] = [];
  const auth = makeAuth({
    database, site: at, botSecret, signUps, secret: "Zk3v9QpX7sLr2TnB8wYc5HfJ1mDa6GeU", later: () => {},
    send: async (to, email) => { mail.push({ to, subject: email.subject, link: /http\S+/.exec(asText(email))![0] }); },
  });
  const call = (path: string, body?: object, headers = {}) => auth.handler(new Request(path.startsWith("http") ? path : at + "/api/auth" + path, {
    method: body ? "POST" : "GET", body: body && JSON.stringify(body), headers: { "Content-Type": "application/json", Origin: at, "x-captcha-response": "pass", ...headers },
  }));
  return { auth, mail, call, database };
}
const someone = { name: "", email: "kid@example.com", password: "correct horse", born: "2000-01", terms, callbackURL: "/" };

test("13 and up, going by the month", () => {
  const now = new Date("2026-12-17");
  for (const yes of ["2013-11", "2000-01"]) assert.ok(oldEnough(yes, now), yes);
  for (const no of ["2013-12", "2014-01", "2030-01", "1800-01", "2013", "2013-13", "", undefined]) assert.ok(!oldEnough(no, now), String(no));
});

test("the migrations have everything Better Auth needs", async () => {
  const { toBeCreated, toBeAdded } = await getMigrations(start().auth.options);
  assert.deepEqual([toBeCreated, toBeAdded], [[], []]);
});

test("sign up, confirm, sign in", async () => {
  const { mail, call, database } = start();
  const year = new Date().getFullYear() - 10;
  assert.equal((await call("/sign-up/email", { ...someone, born: `${year}-01` })).status, 403);
  assert.equal((await call("/sign-up/email", { ...someone, born: undefined })).status, 403);
  assert.equal((await call("/sign-up/email", { ...someone, terms: undefined })).status, 400);
  assert.equal((await call("/sign-up/email", { ...someone, terms: "1999-01-01" })).status, 400);
  assert.equal(database.prepare('SELECT count(*) AS n FROM "user"').get()!.n, 0);

  const first = await call("/sign-up/email", someone);
  assert.equal(first.status, 200);
  assert.equal(database.prepare('SELECT terms FROM "user"').get()!.terms, terms);
  assert.equal(first.headers.get("set-cookie"), null);
  assert.equal((await call("/sign-in/email", someone)).status, 403);

  const confirmed = await call(mail[0]!.link);
  assert.match(confirmed.headers.get("set-cookie") ?? "", /session_token=.+HttpOnly/);
  assert.equal((await call("/sign-in/email", someone)).status, 200);
  assert.equal((await call("/sign-in/email", { ...someone, password: "wrong horse" })).status, 401);

  // signing up again looks the same from outside, and the real owner gets told
  const again = await call("/sign-up/email", someone);
  assert.equal(again.status, 200);
  assert.deepEqual(Object.keys(await again.json()), Object.keys(await first.json()));
  assert.equal(mail.at(-1)!.subject, "You already have an account");
});

test("bots can't sign up or send password emails", async () => {
  const live = "https://runthisthing.com", good = { success: true, action: "account", hostname: "runthisthing.com" };
  const { call, database, mail } = start("open", live), people = () => database.prepare('SELECT count(*) AS n FROM "user"').get()!.n;
  const up = async (headers = {}, path = "/sign-up/email") => (database.exec('DELETE FROM "rateLimit"'), await call(path, someone, headers)).status;
  verdict = good;
  assert.equal(await up({ "x-captcha-response": "" }), 400);
  for (const bad of [{ ...good, success: false }, { ...good, action: "other" }, { ...good, hostname: "example.com" }, { success: true }]) {
    verdict = bad;
    assert.equal(await up(), 403);
    assert.equal((await call("/request-password-reset", { email: someone.email })).status, 403);
  }
  for (const path of ["//sign-up/email", "/sign-up/email/", "/sign-up//email", "/sign%2Dup/email", "/SIGN-UP/email", "/x/../sign-up/email", "/sign-up/email?a=1", "/sign-up/./email"]) assert.notEqual(await up({}, path), 200, path);
  assert.deepEqual([people(), mail.length], [0, 0]);

  verdict = good;
  assert.equal(await start("open", live, "").call("/sign-up/email", someone).then(r => r.status), 500); // no secret, no sign-ups
  assert.deepEqual([await up(), people()], [200, 1]);
  assert.deepEqual([asked.at(-1).secret, asked.at(-1).response], ["shh", "pass"]);
  const before = asked.length;
  assert.equal((await call("/sign-in/email", someone)).status, 403); // not confirmed yet
  assert.equal(asked.length, before);
  verdict = { success: true };
});

test("closed sign-ups only let in invited emails", async () => {
  const up = async (signUps: string, email?: unknown) => (await start(signUps).call("/sign-up/email", { ...someone, email })).status;
  for (const list of ["", "other@example.com", "bigkid@example.com", "Open"]) assert.equal(await up(list, someone.email), 403, list);
  for (const bad of ["", undefined, ["kid@example.com"], "kid@example.com,"]) assert.notEqual(await up("kid@example.com,", bad), 200, String(bad));
  assert.deepEqual([await up("a@b.c, Kid@example.com\n", "KID@example.com"), await up("open", someone.email)], [200, 200]);

  // people who already have accounts can still get in
  const { mail, call } = start("kid@example.com");
  await call("/sign-up/email", someone);
  await call(mail[0]!.link);
  assert.equal((await call("/sign-in/email", someone)).status, 200);
});

test("a new password signs out everywhere else", async () => {
  const { auth, mail, call } = start();
  await call("/sign-up/email", someone);
  const cookie = (await call(mail[0]!.link)).headers.get("set-cookie")!.split(";")[0]!;
  const signedIn = () => auth.api.getSession({ headers: new Headers({ cookie }) });
  assert.ok(await signedIn());

  await call("/request-password-reset", { email: someone.email, redirectTo: "/" });
  const token = /reset-password\/([^?]+)/.exec(mail.at(-1)!.link)![1];
  assert.equal((await call("/reset-password", { token, newPassword: "battery staple" })).status, 200);
  assert.equal(await signedIn(), null);
  assert.equal((await call("/sign-in/email", someone)).status, 401);
  assert.equal((await call("/sign-in/email", { ...someone, password: "battery staple" })).status, 200);
  assert.equal((await call("/reset-password", { token, newPassword: "third password" })).status, 400); // links work once
});

test("other sites can't use it, and guessing gets stopped", async () => {
  const { call } = start();
  assert.equal((await call("/sign-up/email", { ...someone, callbackURL: "https://evil.example/" })).status, 403);
  assert.equal((await call("/sign-in/email", someone, { Origin: "https://evil.example", Cookie: "a=b" })).status, 403);
  const tries = [];
  for (let i = 0; i < 22; i++) tries.push((await call("/sign-in/email", someone)).status);
  assert.equal(tries.at(-1), 429);
});

test("changing your email and deleting your account", async () => {
  const { mail, call, database } = start();
  await call("/sign-up/email", someone);
  const cookie = (await call(mail[0]!.link)).headers.get("set-cookie")!.split(";")[0]!;
  const as = (path: string, body?: object) => call(path, body, { cookie });

  assert.equal((await as("/change-email", { newEmail: "new@example.com", callbackURL: "/" })).status, 200);
  assert.deepEqual([mail.at(-1)!.to, mail.at(-1)!.subject], [someone.email, "Change your email?"]);
  await call(mail.at(-1)!.link);
  assert.deepEqual([mail.at(-1)!.to, mail.at(-1)!.subject], ["new@example.com", "Confirm your email"]);
  assert.equal(database.prepare('SELECT email FROM "user"').get()!.email, someone.email); // not until the new one is confirmed
  await call(mail.at(-1)!.link);
  assert.equal(database.prepare('SELECT email FROM "user"').get()!.email, "new@example.com");

  const id = database.prepare('SELECT id FROM "user"').get()!.id as string;
  database.prepare("INSERT INTO people (id, name) VALUES (?, 'kid')").run(id);
  assert.equal((await as("/delete-user", { password: "wrong horse" })).status, 400);
  assert.equal((await as("/delete-user", { password: someone.password })).status, 200);
  assert.deepEqual([database.prepare('SELECT count(*) AS n FROM "user"').get()!.n, database.prepare("SELECT count(*) AS n FROM people").get()!.n], [0, 0]);
});

test("emails can't be used to sneak in HTML", () => {
  const html = asHtml({ subject: "Hi", before: `to "<img src=x>"@evil.example`, button: "Go", url: "https://a.example/?a=1&b=2", after: "" }, "https://runthisthing.com");
  assert.ok(!html.includes("<img src=x"));
  assert.equal(html.split('href="https://a.example/?a=1&#38;b=2"').length, 3); // the button and the spare link
});
