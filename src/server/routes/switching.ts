// Switching into another account without its password. Your session stays yours and only says which account you're using,
// and that gets checked on every request, so taking someone off the list works right away
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request, type RequestHandler } from "express";
import type { Email } from "../email.ts";
import { poke } from "../live.ts";
import { img } from "./programs.ts";

export type Seat = { session: string; person: string; acting?: string | null };
type SeatOf = (req: Request) => Promise<Seat | undefined>;

const most = 10;
const safe = (id: string) => `coalesce((SELECT twoFactorEnabled FROM "user" WHERE id = ${id}), 0)`;
// the site's own account doesn't need an upgrade, or count as your other one
const ours = "a.name = 'runthisthing'";
const all = "FROM switchers s JOIN people a ON a.id = s.account JOIN people o ON o.id = s.person";
const ready = `(s.accepted = 1 AND (${ours} OR o.paid > unixepoch() * 1000) AND ${safe("o.id")} >= ${safe("a.id")})`;

/** The account they switched into, if they still can */
export const switchedTo = async (db: D1Database, seat?: Seat) =>
  seat?.acting && await db.prepare(`SELECT 1 ${all} WHERE s.account = ? AND s.person = ? AND ${ready}`).bind(seat.acting, seat.person).first() ? seat.acting : undefined;

/** For what takes really signing in to the account */
export const notSwitched = (db: D1Database, seatOf: SeatOf): RequestHandler => async (req, res, next) => {
  if (["GET", "HEAD"].includes(req.method) || !await switchedTo(db, await seatOf(req))) return next();
  res.status(403).json({ error: "You have to sign in to this account to do that." });
};

/** A tab that was open before you switched still shows the old account, so nothing from it can go out as the new one */
export const sameAccount = (db: D1Database, userId: (req: Request) => Promise<string | undefined>): RequestHandler => async (req, res, next) => {
  const name = req.get("x-account");
  if (!name || ["GET", "HEAD"].includes(req.method) || req.path === "/switch") return next();
  const me = await userId(req);
  if (!me || await db.prepare("SELECT 1 FROM people WHERE id = ? AND name = ?").bind(me, name).first()) return next();
  res.status(409).json({ error: "You switched accounts in another tab. Reload the page." });
};

/** What the profile menu can switch to */
export const accounts = async (db: D1Database, seat?: Seat) => {
  if (!seat) return { accounts: [], switched: false };
  const now = await switchedTo(db, seat);
  const { results } = await db.prepare(`SELECT name, nick FROM people WHERE id <> ?2 AND (id = ?1 OR id IN (SELECT a.id ${all} WHERE s.person = ?1 AND ${ready})) ORDER BY id = ?1 DESC, name`)
    .bind(seat.person, now ?? seat.person).all();
  return { accounts: results, switched: !!now };
};

export function switching(db: D1Database, seatOf: SeatOf, { site, send }: { site: string; send: (to: string, email: Email) => Promise<void> }) {
  const router = Router();
  const signIn = { error: "Sign in first." }, gone = { error: "That invite is gone." };

  // who can switch into this account, and the ones you can switch into
  router.get("/switch", async (req, res) => {
    const seat = await seatOf(req), me = seat?.person ?? "", face = `(SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img`;
    if (await switchedTo(db, seat)) return void res.json({ people: [], accounts: [] });
    const [{ results: people }, { results: accounts }] = await Promise.all([
      db.prepare(`SELECT o.name, o.nick, ${face}, s.accepted ${all} WHERE s.account = ? ORDER BY s.created`).bind(me).all(),
      db.prepare(`SELECT a.name, a.nick, ${face.replace("o.picture", "a.picture")}, s.accepted, ${ready} AS ready ${all} WHERE s.person = ? ORDER BY s.created`).bind(me).all(),
    ]);
    res.json({ people, accounts });
  });

  // your own name goes back
  router.post("/switch", async (req, res) => {
    const seat = await seatOf(req);
    if (!seat) return void res.status(401).json(signIn);
    const { meta } = await db.prepare(`UPDATE session SET acting = (SELECT id FROM people WHERE name = ?2 AND id <> ?3) WHERE id = ?1
      AND EXISTS (SELECT 1 FROM people WHERE name = ?2 AND id = ?3 UNION ALL SELECT 1 ${all} WHERE a.name = ?2 AND s.person = ?3 AND ${ready})`).bind(seat.session, String(req.body?.name ?? ""), seat.person).run();
    if (!meta.changes) return void res.status(403).json({ error: "You can't switch into that account." });
    res.json({});
  });

  router.use(["/switch", "/switchers"], notSwitched(db, seatOf));

  router.put("/switch/:name", async (req, res) => {
    const me = (await seatOf(req))?.person;
    if (!me) return void res.status(401).json(signIn);
    const others = `(SELECT count(*) FROM switchers x JOIN people y ON y.id = x.account WHERE x.person = ?2 AND x.accepted = 1 AND y.name <> 'runthisthing')`;
    const it = await db.prepare(`SELECT a.id, a.name, o.name AS who, ${ours} AS ours, o.paid > unixepoch() * 1000 AS paid, ${safe("o.id")} >= ${safe("a.id")} AS safe, ${others} AS others,
      (SELECT email FROM "user" WHERE id = a.id) AS email ${all} WHERE a.name = ?1 AND s.person = ?2 AND s.accepted = 0`).bind(req.params.name, me)
      .first<{ id: string; name: string; who: string; ours: number; paid: number; safe: number; others: number; email: string | null }>();
    if (!it) return void res.status(404).json(gone);
    if (!it.safe) return void res.status(403).json({ error: "Turn on two-step sign-in first." });
    if (!it.ours && !it.paid) return void res.status(403).json({ error: "Upgrade to switch between accounts." });
    if (!it.ours && it.others) return void res.status(403).json({ error: "You can only switch into one other account." });
    // votes on each other's things don't count anymore
    const [done] = await db.batch([
      db.prepare(`UPDATE switchers SET accepted = 1 WHERE account = ?1 AND person = ?2 AND (?3 = 1 OR ${others} = 0)`).bind(it.id, me, it.ours),
      db.prepare("DELETE FROM likes WHERE person IN (?1, ?2) AND program IN (SELECT program FROM developers WHERE person IN (?1, ?2))").bind(it.id, me),
      db.prepare("DELETE FROM comment_votes WHERE person IN (?1, ?2) AND comment IN (SELECT id FROM comments WHERE author IN (?1, ?2))").bind(it.id, me),
      db.prepare("DELETE FROM post_votes WHERE person IN (?1, ?2) AND post IN (SELECT id FROM posts WHERE author IN (?1, ?2))").bind(it.id, me),
    ]);
    if (!done!.meta.changes) return void res.status(404).json(gone);
    // so nobody can get on the list without the owner finding out. It already worked, so a lost email can't undo it
    if (it.email) await send(it.email, {
      subject: "Someone can switch into your account", before: `@${it.who} can now switch into your RunThisThing account, @${it.name}.`,
      button: "See Who Can Switch In", url: `${site}/settings#accounts`, after: "If you didn't add them, remove them and change your password.",
    }).catch(console.error);
    res.json({});
  });
  // says no, or leaves
  router.delete("/switch/:name", async (req, res) => {
    await db.prepare("DELETE FROM switchers WHERE person = ? AND account = (SELECT id FROM people WHERE name = ?)").bind((await seatOf(req))?.person ?? "", req.params.name).run();
    res.json({});
  });

  router.post("/switchers", async (req, res) => {
    const me = (await seatOf(req))?.person, names = req.body?.names;
    if (!me) return void res.status(401).json(signIn);
    if (!Array.isArray(names) || !names.length || names.some(n => typeof n !== "string")) return void res.status(400).json({ error: "That request doesn't look right." });
    const { results: who } = await db.prepare(`SELECT id, name, id = ?2 OR EXISTS (SELECT 1 FROM blocks WHERE person IN (?2, people.id) AND blocked IN (?2, people.id)) AS blocked
      FROM people WHERE name IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(names), me).all<{ id: string; name: string; blocked: number }>();
    if (who.length < new Set(names.map(n => n.toLowerCase())).size) return void res.status(404).json({ error: "Nobody has that username." });
    const blocked = who.find(p => p.blocked);
    if (blocked) return void res.status(403).json({ error: `You can't add ${blocked.name}.` });
    const { meta } = await db.prepare(`INSERT INTO switchers (account, person) SELECT o.id, value FROM json_each(?2) JOIN people o ON o.id = ?1
      WHERE (SELECT count(*) FROM (SELECT person FROM switchers WHERE account = ?1 UNION SELECT value FROM json_each(?2))) <= ${most} ON CONFLICT DO UPDATE SET person = excluded.person`).bind(me, JSON.stringify(who.map(p => p.id))).run();
    if (!meta.changes) return void res.status(403).json({ error: `You can add up to ${most} people.` });
    poke(...who.map(p => p.id));
    res.status(201).json({});
  });
  router.delete("/switchers/:name", async (req, res) => {
    await db.prepare("DELETE FROM switchers WHERE account = ? AND person = (SELECT id FROM people WHERE name = ?)").bind((await seatOf(req))?.person ?? "", req.params.name).run();
    res.json({});
  });

  return router;
}
