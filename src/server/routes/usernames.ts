// Asking for a username someone isn't using, and how moderators decide: votes and a private discussion.
// src/server/chores.ts hands the username over
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request } from "express";
import type { Email } from "../email.ts";
import { pokeAll } from "../live.ts";
import { things } from "../things.ts";
import { needed } from "../votes.ts";
import { badText, textFrom } from "./comments.ts";
import { moderatorFrom } from "./reports.ts";

const day = 86400000;
export const wait = 30 * day;
/** How many moderators voted each way on r. Only counts people who are still moderators */
const count = (yes: 0 | 1) => `(SELECT count(*) FROM votes JOIN moderators USING (person) WHERE kind = 'username' AND target = CAST(r.id AS TEXT) AND yes = ${yes})`;

type Setup = { site: string; send: (to: string, email: Email) => Promise<void> };

export function usernames(db: D1Database, userId: (req: Request) => Promise<string | undefined>, { site, send }: Setup, real = userId) {
  const router = Router(), moderator = moderatorFrom(db, real);

  router.get("/usernames/mine", async (req, res) => {
    res.json(await db.prepare("SELECT name, created, approved + ? AS ready FROM username_requests WHERE person = ? AND closed IS NULL").bind(wait, await userId(req) ?? "").first() ?? {});
  });

  router.post("/usernames", async (req, res) => {
    const me = await userId(req), name = String(req.body?.name ?? ""), why = textFrom(req.body?.why), now = Date.now();
    if (!me) return void res.status(401).json({ error: "Sign in first." });
    if (!why || why.length > 500) return void res.status(400).json({ error: "Say why, in 500 letters or less." });
    const owner = await db.prepare("SELECT id, name FROM people WHERE name = ?").bind(name).first<{ id: string; name: string }>();
    if (!owner) return void res.status(404).json({ error: "Nobody has that username." });
    if (owner.id === me) return void res.status(400).json({ error: "That's your username now." });
    const lately = await db.prepare("SELECT count(*) AS n, coalesce(sum(closed IS NULL), 0) AS open FROM username_requests WHERE person = ? AND (created > ? OR closed IS NULL)").bind(me, now - 30 * day).first<{ n: number; open: number }>();
    if (lately!.open) return void res.status(409).json({ error: "You already asked for one." });
    if (lately!.n >= 3) return void res.status(429).json({ error: "You can ask 3 times a month." });
    const { meta } = await db.prepare("INSERT INTO username_requests (person, owner, name, why, created) SELECT id, ?2, ?3, ?4, ?5 FROM people WHERE id = ?1 ON CONFLICT DO NOTHING").bind(me, owner.id, owner.name, why, now).run();
    if (!meta.changes) return void res.status(403).json({ error: "Pick a username first." });
    res.status(201).json({});
  });

  router.delete("/usernames/mine", async (req, res) => {
    await db.prepare("UPDATE username_requests SET closed = ?, outcome = 'canceled' WHERE person = ? AND closed IS NULL").bind(Date.now(), await userId(req) ?? "").run();
    res.json({});
  });

  // moderators don't see ones they're part of
  router.get("/usernames", async (req, res) => {
    const me = await moderator(req);
    if (!me) return void res.status(403).json({ error: "Only moderators can see this." });
    const { results } = await db.prepare(`
      SELECT r.id, r.name, r.why, r.created, r.approved + ?2 AS ready, o.name AS by, o.nick AS byNick, w.nick, w.joined, coalesce(u.active, w.joined) AS used,
        (SELECT count(*) FROM programs WHERE owner = w.id) AS programs,
        (SELECT count(*) FROM notes WHERE kind = 'username' AND target = CAST(r.id AS TEXT)) AS notes,
        (SELECT json_group_array(json_object('name', p.name, 'yes', v.yes)) FROM votes v JOIN moderators m ON m.person = v.person JOIN people p ON p.id = v.person WHERE v.kind = 'username' AND v.target = CAST(r.id AS TEXT)) AS votes
      FROM username_requests r JOIN people o ON o.id = r.person JOIN people w ON w.id = r.owner LEFT JOIN "user" u ON u.id = w.id
      WHERE r.closed IS NULL AND ?1 NOT IN (r.person, r.owner) ORDER BY r.approved IS NOT NULL, r.created LIMIT 100`).bind(me, wait).all<{ votes: string }>();
    res.json(results.map(r => ({ ...r, votes: JSON.parse(r.votes) })));
  });

  router.post("/usernames/:id/vote", async (req, res) => {
    const me = await moderator(req), { id } = req.params, yes = req.body?.yes, now = Date.now();
    if (!me) return void res.status(403).json({ error: "Only moderators can do that." });
    if (typeof yes !== "boolean") return void res.status(400).json({ error: "That request doesn't look right." });
    const open = "r.id = ?1 AND r.closed IS NULL AND r.approved IS NULL";
    const [voted, approved, declined] = await db.batch([
      db.prepare(`INSERT INTO votes (kind, target, person, yes) SELECT 'username', CAST(r.id AS TEXT), ?2, ?3 FROM username_requests r
        WHERE ${open} AND ?2 NOT IN (r.person, r.owner) ON CONFLICT DO UPDATE SET yes = excluded.yes`).bind(id, me, +yes),
      db.prepare(`UPDATE username_requests AS r SET approved = ?2 WHERE ${open} AND ${count(1)} >= ${needed}`).bind(id, now),
      db.prepare(`UPDATE username_requests AS r SET closed = ?2, outcome = 'declined' WHERE ${open} AND ${count(0)} >= ${needed}`).bind(id, now),
    ]);
    if (!voted!.meta.changes) return void res.status(403).json({ error: "It's already decided, or you can't vote on it." });
    if (declined!.meta.changes) await db.prepare("INSERT INTO removals (person, kind, what, created) SELECT person, 'no-name', name, ?2 FROM username_requests WHERE id = ?1").bind(id, now).run();
    if (declined!.meta.changes) await pokeAll(db, "SELECT person FROM username_requests WHERE id = ?", id);
    if (approved!.meta.changes) try {
      const owner = await db.prepare(`SELECT u.email, r.name FROM username_requests r JOIN "user" u ON u.id = r.owner WHERE r.id = ?`).bind(id).first<{ email: string; name: string }>();
      await send(owner!.email, {
        subject: "Do you still want your username?", button: "Keep My Username", url: `${site}/account`,
        before: `Someone asked for your RunThisThing username, ${owner!.name}, because it looks like you stopped using your account. Sign in by ${new Date(now + wait).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })} to keep it.`,
        after: "If you don't, they get the username and your account gets a new one. You won't lose anything you made.",
      });
    } catch (error) {
      // they have to get the email, so it isn't approved until it's sent
      await db.batch([
        db.prepare("UPDATE username_requests SET approved = NULL WHERE id = ?").bind(id),
        db.prepare("DELETE FROM votes WHERE kind = 'username' AND target = ? AND person = ?").bind(id, me),
      ]);
      throw error;
    }
    res.json({});
  });

  // who it's about, so a moderator can't read what the others say about them
  const about = async (kind: string, target: string): Promise<(string | null)[]> => {
    if (kind === "username") return Object.values(await db.prepare("SELECT person, owner FROM username_requests WHERE id = ?").bind(target).first<Record<string, string>>() ?? {});
    const thing = things[kind];
    const found = thing && await db.prepare(`SELECT ${thing.who} AS who FROM ${thing.table} x WHERE ${thing.where}`).bind(target).first<{ who: string | null }>();
    return [found ? found.who : (await db.prepare("SELECT person FROM evidence WHERE kind = ? AND target = ? ORDER BY id DESC LIMIT 1").bind(kind, target).first<{ person: string | null }>())?.person ?? null];
  };
  const allowed = async (req: Request<{ kind: string; target: string }>) => {
    const me = await moderator(req as unknown as Request), { kind, target } = req.params;
    const real = me && await db.prepare("SELECT 1 FROM reports WHERE kind = ?1 AND target = ?2 UNION SELECT 1 FROM username_requests WHERE ?1 = 'username' AND CAST(id AS TEXT) = ?2 UNION SELECT 1 FROM suspensions WHERE ?1 = 'person' AND person = ?2").bind(kind, target).first();
    return real && !(await about(kind, target)).includes(me) ? me : undefined;
  };

  router.get("/notes/:kind/:target", async (req, res) => {
    if (!await allowed(req)) return void res.status(403).json({ error: "You can't see this." });
    const { results } = await db.prepare("SELECT n.text, n.created, o.name AS by, o.nick AS byNick FROM notes n LEFT JOIN people o ON o.id = n.person WHERE n.kind = ? AND n.target = ? ORDER BY n.id LIMIT 500").bind(req.params.kind, req.params.target).all();
    res.json(results);
  });

  router.post("/notes/:kind/:target", async (req, res) => {
    const me = await allowed(req), text = textFrom(req.body?.text);
    if (!me) return void res.status(403).json({ error: "You can't do that." });
    if (!text) return void res.status(400).json({ error: badText("Comments") });
    await db.prepare("INSERT INTO notes (kind, target, person, text, created) VALUES (?, ?, ?, ?, ?)").bind(req.params.kind, req.params.target, me, text, Date.now()).run();
    res.status(201).json({});
  });

  return router;
}
