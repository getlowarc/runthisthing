import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { createOTP } from "@better-auth/utils/otp";
import { getMigrations } from "better-auth/db/migration";
import { oldEnough } from "../src/age.ts";
import { qr } from "../src/qr.ts";
import { terms } from "../src/terms.ts";
import { asHtml, asText } from "../src/server/email.ts";
import { makeAuth } from "../src/server/auth.ts";
import { cleanInvite, invites, newInvite } from "../src/server/invites.ts";
import { mostSignUps, networkOf, networks } from "../src/server/networks.ts";

const folder = new URL("../migrations/", import.meta.url);
const site = "http://localhost:5173";

// stands in for Cloudflare's bot check
let verdict: object = { success: true };
const asked: any[] = [], realFetch = globalThis.fetch;
// and this stands in for GitHub
let github = { id: 7, email: "kid@example.com", verified: true };
globalThis.fetch = async (url, init) => {
  const to = String(url instanceof Request ? url.url : url);
  if (to.startsWith("https://github.com/login/oauth/access_token")) return Response.json({ access_token: "gho_x", token_type: "bearer", scope: "user:email" });
  if (to === "https://api.github.com/user") return Response.json({ id: github.id, login: "kid", name: "Real Name", avatar_url: "https://avatars.example/k.png", email: null });
  if (to === "https://api.github.com/user/emails") return Response.json([{ email: github.email, primary: true, verified: github.verified }]);
  if (!to.startsWith("https://challenges.cloudflare.com/")) return realFetch(url, init);
  asked.push(JSON.parse(String(init?.body)));
  return Response.json(verdict);
};

const asD1 = (db: DatabaseSync) => ({ prepare: (sql: string) => ({ bind: (...v: any[]) => ({ first: async () => db.prepare(sql).get(...v) ?? null, run: async () => db.prepare(sql).run(...v) }) }) }) as any;
function start(signUps = "open", at = site, botSecret: string | undefined = "shh") {
  const database = new DatabaseSync(":memory:");
  for (const file of readdirSync(folder).sort()) database.exec(readFileSync(new URL(file, folder), "utf8"));
  database.prepare("UPDATE site SET sign_ups = ?").run(signUps === "open" ? 0 : null);
  const mail: { to: string; subject: string; link: string }[] = [];
  const auth = makeAuth({
    database, site: at, botSecret, invites: invites(asD1(database)), networks: networks(asD1(database)), ways: { github: { clientId: "id", clientSecret: "shh" } }, secret: "Zk3v9QpX7sLr2TnB8wYc5HfJ1mDa6GeU", later: () => {},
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

test("signing up and in with GitHub", async () => {
  const { auth, call, database } = start("open"), people = () => database.prepare('SELECT count(*) AS n FROM "user"').get()!.n;
  const go = async (body: object, cookie = "") => {
    database.exec('DELETE FROM "rateLimit"');
    const started = await call("/sign-in/social", { provider: "github", callbackURL: "/in", newUserCallbackURL: "/new", errorCallbackURL: "/account", ...body }, { cookie });
    if (started.status !== 200) return String(started.status);
    const state = new URL((await started.json()).url).searchParams.get("state")!;
    const back = await call(`/callback/github?code=c&state=${state}`, undefined, { cookie: started.headers.getSetCookie().map(c => c.split(";")[0]).join("; ") + (cookie && "; " + cookie) });
    return [back.headers.get("location"), back.headers.getSetCookie().find(c => c.includes("session_token="))?.split(";")[0] ?? ""] as const;
  };
  const up = { requestSignUp: true, born: "2000-01", terms };

  // signing in with no account sends you back to sign up
  assert.match(String((await go({}))[0]), /error=signup_disabled/);
  // the server checks the age and Terms itself
  assert.equal(await go({ ...up, born: "2020-01" }), "403");
  assert.equal(await go({ ...up, terms: undefined }), "400");
  assert.equal(await go({ provider: "github", idToken: { token: "x" } }), "403");
  github.verified = false;
  assert.match(String((await go(up))[0]), /error=unconfirmed/);
  github.verified = true;
  assert.equal(people(), 0);

  const [to, cookie] = await go(up);
  assert.equal(to, "/new");
  assert.ok(cookie);
  const made = database.prepare('SELECT u.name, u.image, u.terms, a.accessToken, a.refreshToken, a.accountId FROM "user" u JOIN account a ON a.userId = u.id').get()!;
  assert.deepEqual({ ...made }, { name: "", image: null, terms, accessToken: null, refreshToken: null, accountId: "7" });
  assert.equal((await go({}))[0], "/in");

  // a password can be added, then GitHub taken off
  const headers = { cookie, Origin: site, "Content-Type": "application/json" };
  const mine = async () => (await (await call("/list-accounts", undefined, { cookie })).json()).map((a: any) => a.providerId).sort();
  assert.equal((await call("/unlink-account", { accountId: "x" }, { cookie })).status, 400);
  await auth.api.setPassword({ body: { newPassword: "correct horse" }, headers: new Headers(headers) });
  assert.deepEqual(await mine(), ["credential", "github"]);
  const gh = (await (await call("/list-accounts", undefined, { cookie })).json()).find((a: any) => a.providerId === "github");
  assert.equal((await call("/unlink-account", { accountId: gh.id }, { cookie })).status, 200);
  assert.deepEqual(await mine(), ["credential"]);

  // a matching email isn't enough to get into someone else's account
  const other = start("open");
  await other.call("/sign-up/email", { ...someone, email: "kid@example.com" });
  await other.call(other.mail[0]!.link);
  const go2 = async () => {
    const started = await other.call("/sign-in/social", { provider: "github", callbackURL: "/in", errorCallbackURL: "/account", ...up });
    const state = new URL((await started.json()).url).searchParams.get("state")!;
    return (await other.call(`/callback/github?code=c&state=${state}`, undefined, { cookie: started.headers.getSetCookie().map(c => c.split(";")[0]).join("; ") })).headers.get("location");
  };
  assert.match((await go2())!, /error=account_not_linked/);

  // closed sign-ups cover GitHub too
  const closed = start(""), code = newInvite();
  const tryWith = async (invite: string) => {
    const started = await closed.call("/sign-in/social", { provider: "github", callbackURL: "/in", errorCallbackURL: "/account", ...up });
    const state = new URL((await started.json()).url).searchParams.get("state")!;
    const back = await closed.call(`/callback/github?code=c&state=${state}`, undefined, { cookie: started.headers.getSetCookie().map(c => c.split(";")[0]).join("; ") + invite });
    return [back.headers.get("location"), closed.database.prepare('SELECT count(*) AS n FROM "user"').get()!.n];
  };
  assert.deepEqual([(await tryWith(""))[1], (await tryWith("; invite=" + code))[1]], [0, 0]);
  assert.match(String((await tryWith("; invite=" + code))[0]), /error=closed/);
  closed.database.prepare("INSERT INTO invite_codes VALUES (?, 0, 1)").run(code);
  assert.deepEqual(await tryWith("; invite=" + code), ["/in", 1]);
  github = { ...github, id: 8, email: "other@example.com" };
  assert.match(String((await tryWith("; invite=" + code))[0]), /error=closed/); // it's used up
  github = { ...github, id: 7, email: "kid@example.com" };
});

test("two-step sign-in", async () => {
  const { call, database } = start("open"), jar = (res: Response) => res.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
  const as = (path: string, body: object | undefined, cookie: string) => (database.exec('DELETE FROM "rateLimit"'), call(path, body, { cookie }));
  const signedIn = async (cookie: string) => !!(await (await as("/get-session", undefined, cookie)).json())?.user;
  const live = () => database.prepare('SELECT count(*) AS n FROM "session"').get()!.n;
  const github = async (body = {}, callbackURL = "/account?next=/dev") => {
    const started = await as("/sign-in/social", { provider: "github", callbackURL, ...body }, ""), state = new URL((await started.json()).url).searchParams.get("state")!;
    return as(`/callback/github?code=c&state=${state}`, undefined, jar(started));
  };
  // signed up with GitHub, and added a password
  const here = jar(await github({ requestSignUp: true, born: "2000-01", terms })), elsewhere = jar(await github());
  const { auth } = { auth: makeAuth({ database, site, invites: invites(asD1(database)), networks: networks(asD1(database)), secret: "Zk3v9QpX7sLr2TnB8wYc5HfJ1mDa6GeU", later: () => {}, send: async () => {} }) };
  await auth.api.setPassword({ body: { newPassword: someone.password }, headers: new Headers({ cookie: here }) });

  assert.equal((await as("/two-factor/enable", {}, here)).status, 400); // it takes the password
  assert.equal((await as("/two-factor/enable", { password: "wrong horse" }, here)).status, 400);
  const { totpURI, backupCodes } = await (await as("/two-factor/enable", { password: someone.password }, here)).json();
  const secret = Buffer.from([...new URL(totpURI).searchParams.get("secret")!].map(c => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("").match(/.{8}/g)!.map(b => parseInt(b, 2))).toString();
  const code = () => createOTP(secret).totp(), wrong = async () => String((Number(await code()) + 500000) % 1000000).padStart(6, "0");
  assert.equal(backupCodes.length, 10);
  const saved = database.prepare('SELECT * FROM "twoFactor"').get()!;
  assert.ok(!JSON.stringify(saved).includes(secret) && !JSON.stringify(saved).includes(backupCodes[0]));

  // it isn't on until a code works
  assert.equal((await as("/two-factor/verify-totp", { code: await wrong() }, here)).status, 401);
  assert.equal((await as("/sign-in/email", someone, "")).headers.getSetCookie().some(c => /session_token=[^;]/.test(c)), true);
  const now = jar(await as("/two-factor/verify-totp", { code: await code() }, here));
  assert.deepEqual([await signedIn(now), await signedIn(here), await signedIn(elsewhere), live()], [true, false, false, 1]); // everywhere else gets signed out

  // a password only gets you to the code
  const half = await as("/sign-in/email", someone, "");
  assert.equal((await half.json()).twoFactorRedirect, true);
  assert.deepEqual([await signedIn(jar(half)), live()], [false, 1]);
  assert.equal((await as("/two-factor/verify-totp", { code: await wrong() }, jar(half))).status, 401);
  assert.equal(await signedIn(jar(await as("/two-factor/verify-totp", { code: await code() }, jar(half)))), true);
  assert.equal((await as("/two-factor/verify-totp", { code: await code() }, jar(half))).status, 401); // once each

  // so does GitHub
  const back = await github();
  assert.equal(back.headers.get("location"), "/account?next=/dev&two-step");
  assert.deepEqual([await signedIn(jar(back)), live()], [false, 2]);
  assert.equal((await github({}, "/")).headers.get("location"), "/account?two-step");
  assert.equal(await signedIn(jar(await as("/two-factor/verify-backup-code", { code: backupCodes[0] }, jar(back)))), true);
  assert.equal((await as("/two-factor/verify-backup-code", { code: backupCodes[0] }, jar(await github()))).status, 401); // once each

  // guessing stops working after 5, and a new password doesn't get around it
  const guess = jar(await as("/sign-in/email", someone, ""));
  for (let i = 0; i < 5; i++) assert.equal((await as("/two-factor/verify-totp", { code: await wrong() }, guess)).status, 401);
  assert.equal((await as("/two-factor/verify-totp", { code: await code() }, guess)).status, 400);
  assert.equal((await as("/update-user", { twoFactorEnabled: false }, now)).status, 400);

  assert.equal((await as("/two-factor/disable", {}, now)).status, 400);
  const off = await as("/two-factor/disable", { password: someone.password }, now);
  assert.equal(off.status, 200);
  assert.equal(await signedIn(jar(await as("/sign-in/email", someone, ""))), true);
  assert.equal((await github()).headers.get("location"), "/account?next=/dev");
});

test("a sign-in can't say it's another account by itself", async () => {
  const { auth, mail, call, database } = start("open"), jar = (res: Response) => res.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
  await call("/sign-up/email", someone);
  await call(mail.at(-1)!.link);
  const cookie = jar(await call("/sign-in/email", { ...someone, acting: "x" })), id = database.prepare('SELECT id FROM "user"').get()!.id as string;
  const acting = async () => (await auth.api.getSession({ headers: new Headers({ cookie }) }))?.session.acting ?? null;
  assert.equal(await acting(), null);
  for (const path of ["/update-session", "/update-user"]) await call(path, { acting: "x" }, { cookie });
  assert.equal(await acting(), null);
  database.prepare("INSERT INTO people (id, name) VALUES (?, 'me'), ('x', 'alt')").run(id);
  database.exec("UPDATE session SET acting = 'x'"); // only the server can
  assert.equal(await acting(), "x");
  database.exec("DELETE FROM people WHERE id = 'x'");
  assert.equal(await acting(), null);
});

test("QR codes", () => {
  // this one was checked against another QR maker
  const squares = qr("otpauth://totp/orbitkid?secret=JBSWY3DPEHPK3PXP&issuer=RunThisThing").flat().map(Number).join("");
  assert.equal(createHash("sha256").update(squares).digest("hex").slice(0, 16), "65368f942b10aac7");
  assert.throws(() => qr("a".repeat(135)));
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

test("sign-ups open at midnight in Florida, without a restart", async t => {
  const { call, database } = start(), midnight = Date.parse("2027-01-01T00:00:00-05:00");
  database.exec("DROP TABLE site; " + readFileSync(new URL("0048_sign_ups.sql", folder), "utf8"));
  t.mock.timers.enable({ apis: ["Date"], now: midnight - 1 });
  assert.equal((await call("/sign-up/email", someone)).status, 403);
  t.mock.timers.setTime(midnight);
  assert.equal((await call("/sign-up/email", someone)).status, 200);
  database.exec("UPDATE site SET sign_ups = NULL");
  assert.equal((await call("/sign-up/email", { ...someone, email: "late@example.com" })).status, 403);
});

test("closed sign-ups take an invite code", async () => {
  const { call, mail, database } = start(""), code = newInvite(), two = newInvite();
  assert.match(code, /^[B-DF-HJ-NP-TV-Z2-9]{4}(-[B-DF-HJ-NP-TV-Z2-9]{4}){2}$/);
  assert.deepEqual([cleanInvite(` ${code.toLowerCase().replaceAll("-", " ")} `), cleanInvite(["a"]), cleanInvite("x".repeat(51))], [code, "", ""]);
  database.prepare("INSERT INTO invite_codes VALUES (?, 0, 1), (?, 0, 2)").run(code, two);
  const people = () => database.prepare('SELECT email FROM "user" ORDER BY createdAt, rowid').all().map(u => (u.email as string).split("@")[0]);
  const up = async (name: string, invite?: string) => { database.exec('DELETE FROM "rateLimit"'); return (await call("/sign-up/email", { ...someone, email: name + "@example.com" }, invite === undefined ? {} : { cookie: "a=b; invite=" + invite })).status; };
  for (const bad of [undefined, "", "BBBB-BBBB-BBBB", "%"]) assert.equal(await up("kid", bad), 403, bad);
  assert.equal((await call("/sign-up/email", { ...someone, invite: code })).status, 403); // it has to be the cookie
  assert.deepEqual(people(), []);

  // it isn't used up until they confirm, so a typo doesn't waste it
  assert.deepEqual([await up("tyop", code), await up("typo", code), people()], [200, 200, ["typo"]]);
  await call(mail.at(-1)!.link);
  assert.deepEqual([await up("friend", code), people()], [403, ["typo"]]);
  assert.equal(database.prepare('SELECT invite FROM "user"').get()!.invite, code);

  // never more accounts than uses, and the confirmed ones stay
  await up("a", two);
  await call(mail.at(-1)!.link);
  assert.deepEqual([await up("b", two), await up("c", two), people()], [200, 200, ["typo", "a", "c"]]);

  // people who already have accounts can still get in
  database.exec("DELETE FROM invite_codes");
  assert.deepEqual([(await call("/sign-in/email", { ...someone, email: "typo@example.com" })).status, await up("d", two)], [200, 403]);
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
  const codes = [];
  for (let i = 0; i < 22; i++) codes.push((await call("/two-factor/verify-totp", { code: "000000" })).status);
  assert.deepEqual([codes[10], codes.at(-1)], [401, 429]);
});

test("changing your email and deleting your account", async () => {
  const { mail, call, database } = start();
  await call("/sign-up/email", someone);
  const cookie = (await call(mail[0]!.link)).headers.get("set-cookie")!.split(";")[0]!;
  const as = (path: string, body?: object) => call(path, body, { cookie });

  assert.equal((await as("/change-email", { newEmail: "new@example.com", callbackURL: "/" })).status, 200);
  assert.deepEqual([mail.at(-1)!.to, mail.at(-1)!.subject], [someone.email, "Change your email?"]);
  await call(mail.at(-1)!.link);
  assert.deepEqual([mail.at(-1)!.to, mail.at(-1)!.subject], ["new@example.com", "Confirm Your Email"]);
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

test("one connection can't make a ton of accounts", async () => {
  for (const [ip, is] of [["203.0.113.9", "203.0.113.9"], ["::ffff:203.0.113.9", "203.0.113.9"], ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2::"], ["2001:0DB8:1:2::9", "2001:db8:1:2::"], ["2001:db8::1", "2001:db8:0:0::"]]) assert.equal(networkOf(ip!), is);
  const { call, database } = start();
  let n = 0;
  const up = async (ip: string) => { database.exec('DELETE FROM "rateLimit"'); return (await call("/sign-up/email", { ...someone, email: `kid${n++}@example.com` }, { "cf-connecting-ip": ip })).status; };
  for (let i = 0; i < mostSignUps; i++) assert.equal(await up("2001:db8:1:2::" + i), 200);
  assert.deepEqual([await up("2001:db8:1:2::ffff"), await up("2001:db8:1:3::1")], [429, 200]);
  database.exec("UPDATE sign_ups SET created = created - 86400000");
  assert.equal(await up("2001:db8:1:2::1"), 200);
  // and a moderator can block one for a while
  database.prepare("INSERT INTO blocked_networks VALUES ('203.0.113.9', 'x', ?)").run(Date.now() + 60000);
  assert.deepEqual([await up("203.0.113.9"), await up("203.0.113.8")], [400, 200]);
  assert.equal((await call("/sign-up/email", { ...someone, email: "kid0@example.com" }, { "cf-connecting-ip": "203.0.113.9" })).status, 400); // doesn't say if an email has an account
  // GitHub and Google too, and they send you back with the reason
  const started = await call("/sign-in/social", { provider: "github", callbackURL: "/in", errorCallbackURL: "/account", requestSignUp: true, born: "2000-01", terms }), state = new URL((await started.json()).url).searchParams.get("state")!;
  Object.assign(github, { id: 99, email: "new@example.com", verified: true });
  const back = await call(`/callback/github?code=c&state=${state}`, undefined, { "cf-connecting-ip": "203.0.113.9", cookie: started.headers.getSetCookie().map(c => c.split(";")[0]).join("; ") });
  assert.match(back.headers.get("location")!, /error=blocked/);
  database.exec("UPDATE blocked_networks SET until = 1");
  assert.equal(await up("203.0.113.9"), 200);
});
