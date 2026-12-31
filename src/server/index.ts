// The server. Cloudflare sends files from dist/ by itself, everything else comes here
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { httpServerHandler } from "cloudflare:node";
import { env, waitUntil } from "cloudflare:workers";
import express, { type ErrorRequestHandler, type Request } from "express";
import { makeAuth } from "./auth.ts";
import { asHtml, asText, type Email } from "./email.ts";
import { emptyTrash, useFiles } from "./blobs.ts";
import { cleanInvite, invites } from "./invites.ts";
import { useRooms } from "./live.ts";
import { networks } from "./networks.ts";
import { checkRest, usePictures, useScanner } from "./pictures.ts";
import { alertModerators, cleanUp, giveUsernames } from "./chores.ts";
import { comments } from "./routes/comments.ts";
import { dev } from "./routes/dev.ts";
import { pages } from "./routes/pages.ts";
import { people } from "./routes/people.ts";
import { posts } from "./routes/posts.ts";
import { programs } from "./routes/programs.ts";
import { progress } from "./routes/progress.ts";
import { quizzes } from "./routes/quizzes.ts";
import { reports, suspended } from "./routes/reports.ts";
import { cancelLeft, payments, webhook } from "./routes/payments.ts";
import { notifications } from "./routes/notifications.ts";
import { usernames } from "./routes/usernames.ts";
import { teams } from "./routes/teams.ts";
import { help } from "./routes/help.ts";
import { accounts, notSwitched, sameAccount, switchedTo, switching, type Seat } from "./routes/switching.ts";

// previews on Cloudflare don't have these, so nothing can count on them until it's used
const local = env.SITE?.startsWith("http://localhost:");

// on your own computer they only show up in the server's window
const send = async (to: string, email: Email) => {
  const { subject } = email, text = asText(email);
  if (local) return console.log(`\nEmail to ${to}\n${subject}\n\n${text}\n`);
  if (!env.EMAIL) throw new Error("Emails aren't set up here");
  await env.EMAIL.send({ from: { email: "noreply@runthisthing.com", name: "RunThisThing" }, to, subject, text, html: asHtml(email, env.SITE!) });
};

let made: ReturnType<typeof makeAuth> | undefined;
const auth = () => made ??= makeAuth({ database: env.DB as never, site: env.SITE, secret: env.SECRET, botSecret: env.TURNSTILE_SECRET || (local ? "1x0000000000000000000000000000000AA" : ""),
  ways: { google: { clientId: env.GOOGLE_ID, clientSecret: env.GOOGLE_SECRET }, github: { clientId: env.GITHUB_ID, clientSecret: env.GITHUB_SECRET } }, invites: invites(env.DB), networks: networks(env.DB), send, later: waitUntil,
  onReset: user => env.DB.prepare("DELETE FROM switchers WHERE account = ?").bind(user).run() }); // whoever knew the old password could have added someone
const once = <T>(find: (req: Request) => Promise<T>) => { // per request
  const asked = new WeakMap<Request, Promise<T>>();
  return (req: Request) => {
    const got = asked.get(req) ?? find(req);
    asked.set(req, got);
    return got;
  };
};
const seatOf = once<Seat | undefined>(async req => {
  const s = await auth().api.getSession({ headers: fromNodeHeaders(req.headers) });
  return s ? { session: s.session.id, person: s.user.id, acting: s.session.acting } : undefined;
});
const switched = once(async req => switchedTo(env.DB, await seatOf(req)));
/** The account they're using, which isn't theirs if they switched */
const userId = once(async req => await switched(req) ?? (await seatOf(req))?.person);
/** Who's really signed in, even if they switched. Moderating goes by this, so nobody gets a second vote */
const real = async (req: Request) => (await seatOf(req))?.person;
/** The same, but only if they switched */
const really = async (req: Request) => await switched(req) && await real(req);

useFiles(env.FILES);
usePictures(local || !env.AI ? undefined : (model, input) => env.AI!.run(model, input), waitUntil);
useScanner(local || !env.THUMBS ? undefined : { bucket: env.THUMBS, url: "https://thumbs.runthisthing.com/" });
useRooms(room => waitUntil(env.ROOMS?.getByName(room).poke().catch(console.error) ?? Promise.resolve()));
const app = express();
app.disable("x-powered-by");

app.get("/api/health", async (_req, res) => {
  await env.DB.prepare("SELECT 1 FROM people LIMIT 1").all();
  res.json({ ok: true });
});
app.get("/api/health/files", async (_req, res) => {
  await env.FILES.head("health"); // it doesn't have to be there, only answer
  res.json({ ok: true });
});

app.use("/api", (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
app.use((req, _res, next) => { // call() in account.ts says why
  const [, method, rest] = req.method === "POST" && /^\/api\/(put|patch|delete)(\/.*)/.exec(req.url) || [];
  if (method) [req.method, req.url] = [method.toUpperCase(), "/api" + rest];
  next();
});
app.get("/api/sign-ups", async (_req, res) => { res.json({ open: await invites(env.DB).open(), ways: Object.keys(auth().options.socialProviders ?? {}) }); });
// for people who only sign in with Google or GitHub. Being signed in is enough, like it is for the rest of Settings
const signedIn = notSwitched(env.DB, seatOf);
app.post("/api/password", signedIn, express.json(), async (req, res) => {
  const newPassword = req.body?.password;
  if (typeof newPassword !== "string" || req.headers.origin !== env.SITE) return void res.status(400).json({ error: "That request doesn't look right." });
  try {
    await auth().api.setPassword({ body: { newPassword }, headers: fromNodeHeaders(req.headers) });
    res.json({});
  } catch (error: any) {
    res.status(error?.statusCode ?? 500).json({ error: error?.body?.code === "PASSWORD_TOO_SHORT" ? "Use at least 8 characters." : error?.body?.message ?? "Something broke on our end. Try again." });
  }
});
const money = () => ({ site: env.SITE!, key: env.STRIPE_KEY, hook: env.STRIPE_HOOK });
app.post("/api/stripe", express.raw({ type: "*/*" }), (req, res, next) => webhook(env.DB, money())(req, res, next)); // needs the body exactly as sent
// it would change your own account while you're looking at the other one
app.use("/api/auth", (req, res, next) => /^\/(sign-|reset-password|request-password-reset|send-verification-email)/.test(req.path) ? next() : signedIn(req, res, next));
app.all("/api/auth/*splat", (req, res) => toNodeHandler(auth())(req, res)); // has to be before express.json

app.use("/api", (req, res, next) => {
  if (req.method === "GET" || req.headers.origin === env.SITE) return next();
  res.status(403).json({ error: "That has to come from the site." }); // stops other sites from using your account
});
app.use("/api", sameAccount(env.DB, userId));
app.use("/api/upgrade", signedIn, express.json(), payments(env.DB, userId, money())); // before suspended, so you can still cancel
app.use("/api", suspended(env.DB, userId));
app.use("/api/programs", programs(env.DB, userId, undefined, real)); // reads bigger requests than the rest
app.use(express.json());
app.post("/api/sign-ups", async (req, res) => {
  const code = cleanInvite(req.body?.code);
  if (await invites(env.DB).works(code)) return void res.json({ code });
  res.status(404).json({ error: "That invite code doesn't work." });
});
app.use("/api/programs", comments(env.DB, userId, "program"));
app.use("/api/posts", posts(env.DB, userId, really), comments(env.DB, userId, "post"));
let lessons: Promise<string[]> | undefined; // vite.config.ts makes the list
app.use("/api/lessons", comments(env.DB, userId, "lesson", () => lessons ??= env.ASSETS.fetch(new URL("/lessons.json", env.SITE)).then(r => r.json() as Promise<string[]>).catch(error => { lessons = undefined; throw error; }), real));
app.use("/api", switching(env.DB, seatOf, { site: env.SITE!, send }), people(env.DB, userId, { site: env.SITE!, send, real, accounts: async req => accounts(env.DB, await seatOf(req)) }), reports(env.DB, userId, real), notifications(env.DB, userId), help(env.DB, userId), dev(env.DB, userId), progress(env.DB, userId), quizzes(env.DB, userId), teams(env.DB, userId), usernames(env.DB, userId, { site: env.SITE!, send }, real));

app.use("/api", (_req, res) => { res.status(404).json({ error: "Nothing here." }); });
// files from another version of the site, see keep in vite.config.ts
app.get("/assets/:name", async (req, res, next) => {
  const file = await env.FILES.get("assets/" + req.params.name);
  if (!file) return next();
  res.type(req.params.name).set("Cache-Control", "public, max-age=31536000, immutable").send(Buffer.from(await file.arrayBuffer()));
});
app.use(pages(env.DB, env.SITE!, path => env.ASSETS.fetch(new URL(path, env.SITE))));
app.use(async (_req, res) => { res.status(404).type("html").send(await (await env.ASSETS.fetch(new URL("/404", env.SITE))).text()); });

const onError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 413) return void res.status(413).json({ error: "That's too big." });
  if (error.status >= 400 && error.status < 500) return void res.status(error.status).json({ error: "That request doesn't look right." });
  console.error(error);
  res.status(500).json({ error: "Something broke on our end. Try again." });
};
app.use(onError);

app.listen(3000);
const node = httpServerHandler({ port: 3000 });

/** Puts a tab in the room for what it's looking at. The normal request decides if they can be there, and which room it is */
async function join(req: globalThis.Request, ...rest: unknown[]) {
  if (!env.ROOMS || req.headers.get("origin") !== env.SITE) return new Response(null, { status: 403 }); // browsers let any site open these
  const headers = new Headers(req.headers);
  for (const name of ["upgrade", "connection"]) headers.delete(name);
  const res: Response = await (node as { fetch: Function }).fetch(new Request(req.url, { headers }), ...rest);
  return res.ok ? env.ROOMS.getByName((await res.json() as { room: string }).room).fetch(req) : res;
}

export { Room } from "./room.ts";

// Mississippi and Tennessee want age checks and parent consent for every account, so no sign-ups from there for now.
// The UK (GB) wants risk assessments, and maybe age checks from May 2027
const closed = new Set(["US-MS", "US-TN"]);
export default {
  async fetch(req: globalThis.Request & { cf?: { country?: string; regionCode?: string } }, ...rest: unknown[]) {
    if (req.headers.get("upgrade") === "websocket" && new URL(req.url).pathname.endsWith("/live")) return join(req, ...rest);
    const signingUp = () => req.url.includes("/api/auth/sign-up") || req.url.includes("/api/auth/sign-in/social") && req.clone().json().then((b: any) => !!b?.requestSignUp, () => false);
    if ((req.cf?.country === "GB" || closed.has(`${req.cf?.country}-${req.cf?.regionCode}`)) && await signingUp()) {
      return Response.json({ message: "You can't make an account from your state or country right now." }, { status: 403 });
    }
    return (node as { fetch: Function }).fetch(req, ...rest);
  },
  scheduled: ({ cron }: { cron: string }) => cron === "0 9 * * *" ? Promise.all([cleanUp(env.DB), giveUsernames(env.DB), emptyTrash(env.DB)]) : Promise.all([alertModerators(env.DB, env.SITE!, send), cancelLeft(env.DB, env.STRIPE_KEY), checkRest(env.DB)]),
};
