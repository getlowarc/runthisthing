// What moderators see: everything reported and not dealt with yet, grouped by what it is. And suspending people
import type { D1Database, D1PreparedStatement } from "@cloudflare/workers-types";
import { Router, type Request, type RequestHandler } from "express";
import { urgent } from "../../reasons.ts";
import { poke, pokeTalk } from "../live.ts";
import { networks } from "../networks.ts";
import { allFine, checkSoon, known, picturesIn, show } from "../pictures.ts";
import { keepCopy, linksOf, moderators, talksAt, things } from "../things.ts";
import { vote, voters } from "../votes.ts";

const day = 86400000;

// all of it, since someone could name a team "block"
const allowed = /^(POST (\/(programs|posts|lessons|people|teams))?\/[^/]+(\/(comments|suggestions)\/[^/]+)?\/report|PUT \/people\/[^/]+\/block|POST \/(notifications\/seen|me\/agree|switch))\/?$/;
/** Suspended people can read, report, block, and delete their own things. Nothing else */
export const suspended = (db: D1Database, userId: (req: Request) => Promise<string | undefined>): RequestHandler => async (req, res, next) => {
  if (["GET", "HEAD", "DELETE"].includes(req.method) || allowed.test(`${req.method} ${req.path}`)) return next();
  const found = await db.prepare("SELECT until FROM suspensions WHERE person = ? AND (until IS NULL OR until > ?)").bind(await userId(req) ?? "", Date.now()).first<{ until: number | null }>();
  if (!found) return next();
  res.status(403).json({ error: `Your account is suspended${found.until ? " until " + new Date(found.until).toLocaleDateString("en-US", { dateStyle: "long" }) : ""}.` });
};

export { moderators };
/** real is who's really signed in, not the account they switched to */
export const moderatorFrom = (db: D1Database, real: (req: Request) => Promise<string | undefined>) => async (req: Request) => {
  const me = await real(req);
  return me && await db.prepare(`SELECT 1 WHERE ? IN ${moderators}`).bind(me).first() ? me : undefined;
};

export function reports(db: D1Database, userId: (req: Request) => Promise<string | undefined>, real = userId) {
  const router = Router(), moderator = moderatorFrom(db, real);

  // who reported stays private, even here. TODO: pages once there are more than 100 at a time
  router.get("/reports", async (req, res) => {
    const me = await moderator(req);
    if (!me) return void res.status(403).json({ error: "Only moderators can see this." });
    const makers = ["c.author", "w.author", "p.owner", "s.person", "(SELECT person FROM team_members WHERE team = t.id AND role = 'leader')",
      "(SELECT person FROM evidence WHERE kind = r.kind AND target = r.target ORDER BY id DESC LIMIT 1)"];
    const maker = (what: "name" | "nick") => `coalesce(${makers.map(id => `(SELECT ${what} FROM people WHERE id = ${id})`).join(", ")})`;
    const { results } = await db.prepare(`
      SELECT r.kind, r.target, count(*) AS count, max(r.created) AS last, json_group_array(json_object('reason', r.reason, 'details', r.details)) AS said,
        coalesce(c.text, w.text, iif(o.nick = '', o.bio, trim(o.nick || char(10) || o.bio, char(10))), t.bio, s.note) AS text, coalesce(p.name, o.name, t.name) AS name,
        ${linksOf(`coalesce(o.id, ${makers.join(", ")})`)} AS links, ${maker("name")} AS by, ${maker("nick")} AS byNick, o.nick,
        EXISTS (SELECT 1 FROM evidence WHERE kind = r.kind AND target = r.target) AS saved, (SELECT count(*) FROM notes WHERE kind = r.kind AND target = r.target) AS notes, ${voters("iif(r.kind = 'person', 'account', r.kind)", "r.target")} AS votes, s.program AS suggestedTo,
        c.program AS onProgram, c.post AS onPost, c.lesson AS onLesson, c.deleted, p.held, coalesce(p.picture, p.next_picture) IS NOT NULL OR coalesce(p.held, 0) AS pictures, (r.kind <> 'site' AND c.id IS NULL AND w.id IS NULL AND p.id IS NULL AND o.id IS NULL AND t.id IS NULL AND s.id IS NULL) AS gone
      FROM reports r
        LEFT JOIN comments c ON r.kind = 'comment' AND c.id = CAST(r.target AS INTEGER)
        LEFT JOIN posts w ON r.kind = 'post' AND w.id = CAST(r.target AS INTEGER)
        LEFT JOIN programs p ON r.kind = 'program' AND p.id = r.target
        LEFT JOIN people o ON r.kind = 'person' AND o.id = r.target
        LEFT JOIN teams t ON r.kind = 'team' AND t.id = CAST(r.target AS INTEGER)
        LEFT JOIN suggestions s ON r.kind = 'suggestion' AND s.id = CAST(r.target AS INTEGER)
      WHERE r.closed IS NULL GROUP BY r.kind, r.target ORDER BY max(r.reason IN (${urgent.map(() => "?")})) DESC, count DESC, last DESC LIMIT 100`).bind(...urgent).all<{ said: string; votes: string; links: string; kind: string; name: string; by: string | null }>();
    const mine = (await db.prepare("SELECT name FROM people WHERE id = ?").bind(me).first<{ name: string }>())!.name;
    res.json(results.filter(r => (r.kind === "person" ? r.name : r.by) !== mine).map(r => ({ ...r, said: JSON.parse(r.said), links: JSON.parse(r.links), votes: JSON.parse(r.votes) })));
  });

  // a reported program's thumbnail, and any picture in its code that didn't pass the check
  router.get("/reports/program/:id/pictures", async (req, res) => {
    const { id } = req.params;
    if (!await moderator(req)) return void res.status(403).json({ error: "Only moderators can see this." });
    if (!await db.prepare("SELECT 1 FROM reports WHERE kind = 'program' AND target = ? AND closed IS NULL").bind(id).first()) return void res.status(409).json({ error: "Someone already dealt with this." });
    const all = await picturesIn(db, id), said = await known(db, all);
    res.json(all.filter(p => p.thumb || said.get(p.hash) === 0).map(p => p.url));
  });

  // a request to let programs load from a site. Allowing it means adding it to sandbox/_headers
  router.post("/sites", async (req, res) => {
    const me = await userId(req), url = URL.parse(String(req.body?.url ?? ""));
    if (!me) return void res.status(401).json({ error: "Sign in to request it" });
    if (!url || !/^(https?|wss?):$/.test(url.protocol) || !/^[a-z0-9.-]+\.[a-z][a-z0-9-]+$/.test(url.hostname) || url.hostname.length > 253) return void res.status(400).json({ error: "Can't request that" });
    const { meta } = await db.prepare(`INSERT INTO reports (person, kind, target, reason, details) SELECT id, 'site', ?2, 'Request', ?3 FROM people
      WHERE id = ?1 AND (SELECT count(*) FROM reports WHERE person = ?1 AND kind = 'site' AND closed IS NULL) < 20
      ON CONFLICT DO UPDATE SET details = excluded.details`).bind(me, url.hostname, (url.origin + url.pathname).slice(0, 500)).run();
    if (!meta.changes) return void res.status(429).json({ error: "Too many requests" });
    res.json({});
  });

  // once it has enough votes, someone still has to add it to sandbox/_headers
  router.post("/sites/:host/vote", async (req, res) => {
    const me = await moderator(req), { host } = req.params, { yes } = req.body ?? {};
    if (!me) return void res.status(403).json({ error: "Only moderators can do that." });
    if (typeof yes !== "boolean") return void res.status(400).json({ error: "That request doesn't look right." });
    if (!await db.prepare("SELECT 1 FROM reports WHERE kind = 'site' AND target = ? AND closed IS NULL").bind(host).first()) return void res.status(409).json({ error: "Someone already dealt with this." });
    await vote(db, "site", host, me, yes);
    res.json({});
  });

  // remove: true removes it, "account" votes to delete the whole account (or takes it back, with yes: false), "name" gives them a random username. A profile only gets cleared.
  // suspend: how many days, 0 is until someone lifts it. block: no new accounts from their connection either, for 30 days. copy: save a locked copy first
  router.post("/reports/:kind/:target", async (req, res) => {
    const me = await moderator(req), { kind, target } = req.params, { remove = false, suspend, block = false, copy, yes = true } = req.body ?? {}, thing = things[kind], now = Date.now();
    if (!me) return void res.status(403).json({ error: "Only moderators can do that." });
    if ((!thing && kind !== "site") || ![false, true, ...kind === "person" ? ["account", "name"] : []].includes(remove) || ![undefined, 0, 1, 7, 30].includes(suspend) || typeof yes !== "boolean" || typeof block !== "boolean" || block && suspend === undefined || !yes && remove !== "account") return void res.status(400).json({ error: "That request doesn't look right." });
    // the reason most people gave
    const open = await db.prepare("SELECT reason FROM reports WHERE kind = ? AND target = ? AND closed IS NULL GROUP BY reason ORDER BY count(*) DESC LIMIT 1").bind(kind, target).first<{ reason: string }>();
    if (!open) return void res.status(409).json({ error: "Someone already dealt with this." });

    const found = thing && await db.prepare(`SELECT ${thing.who} AS who, ${remove === "name" ? "x.name" : thing.what} AS what FROM ${thing.table} x WHERE ${thing.where}`).bind(target).first<{ who: string | null; what: string | null }>();
    // if they already deleted it, the copy still knows who it was
    const who = found?.who ?? (thing && (await db.prepare("SELECT person FROM evidence WHERE kind = ? AND target = ? ORDER BY id DESC LIMIT 1").bind(kind, target).first<{ person: string | null }>())?.person);
    if (who === me) return void res.status(403).json({ error: "Another moderator has to handle this one." });
    const isModerator = !!who && !!await db.prepare("SELECT 1 FROM moderators WHERE person = ?").bind(who).first();
    if ((remove === "account" || suspend !== undefined) && isModerator) return void res.status(403).json({ error: "They're a moderator." });
    if (copy === true && found) await keepCopy(db, kind, target);

    const tell = (what: string, text: string | null) => db.prepare("INSERT INTO removals (person, kind, what, reason, created) SELECT id, ?, ?, ?, ? FROM people WHERE id = ?").bind(what, text, open.reason, now, who ?? "");
    const at = kind === "comment" && remove ? await db.prepare("SELECT parent, program, post, lesson FROM comments WHERE id = ?").bind(target).first<{ parent: number | null; program: string | null; post: number | null; lesson: string | null }>() : null, parent = at?.parent ?? 0;
    const gone: Record<string, D1PreparedStatement[]> = {
      comment: [
        db.prepare("UPDATE comments SET text = '', deleted = 1, pinned = 0 WHERE id = ?").bind(target),
        db.prepare("DELETE FROM comments WHERE id IN (?1, ?2) AND deleted = 1 AND NOT EXISTS (SELECT 1 FROM comments r WHERE r.parent = comments.id)").bind(target, parent),
        db.prepare("DELETE FROM comments WHERE id = ? AND deleted = 1 AND NOT EXISTS (SELECT 1 FROM comments r WHERE r.parent = comments.id)").bind(parent), // the gap above it
      ],
      person: [remove === "account" ? db.prepare(`DELETE FROM "user" WHERE id = ? AND id NOT IN (SELECT person FROM moderators)`).bind(target) // under 13, everything goes
        : remove === "name" ? db.prepare("UPDATE people SET name = 'user-' || lower(hex(randomblob(4))), nick = '' WHERE id = ?").bind(target)
        : db.prepare("UPDATE people SET nick = '', bio = '', picture = NULL, banner = NULL WHERE id = ?").bind(target)],
    };
    // it stays open until there are enough votes
    // and suspending whoever made a hidden program doesn't decide if the program comes back
    const held = kind === "program" && !!await db.prepare("SELECT 1 FROM programs WHERE id = ? AND held = 1").bind(target).first();
    const waiting = remove === "account" && !await vote(db, "account", target, me, yes) || held && !remove && suspend !== undefined;

    // suspending only ever makes it longer. Until lifted takes a vote, so the first one gives them 30 days
    const canLock = suspend !== undefined && !!who && !isModerator;
    const has = canLock ? await db.prepare("SELECT until FROM suspensions WHERE person = ? AND (until IS NULL OR until > ?)").bind(who, now).first<{ until: number | null }>() : null;
    if (canLock && !has) await db.prepare("DELETE FROM votes WHERE kind IN ('suspend', 'lift') AND target = ?").bind(who).run(); // left over from an old one
    const until = suspend === 0 && canLock && has?.until !== null && await vote(db, "suspend", who, me) ? null : now + (suspend || 30) * day;
    const lock = canLock && (!has || has.until !== null && (until === null || until > has.until));
    const network = block && canLock ? await networks(db).last(who) : null;
    const work = [
      ...network ? [db.prepare("INSERT INTO blocked_networks VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET network = excluded.network, until = excluded.until").bind(network, who, now + 30 * day)] : [],
      ...lock && until === null ? [db.prepare("DELETE FROM votes WHERE kind = 'suspend' AND target = ?").bind(who)] : [],
      ...remove && remove !== "account" && found ? [tell(remove === "name" ? "name" : kind, found.what)] : [],
      ...remove === "name" ? [db.prepare("DELETE FROM verification WHERE identifier = 'username:' || ?").bind(target)] : [], // or an old link could bring one back
      ...lock ? [
        db.prepare("INSERT INTO suspensions (person, until, by, created) SELECT id, ?, ?, ? FROM people WHERE id = ? ON CONFLICT DO UPDATE SET until = excluded.until, by = excluded.by, created = excluded.created").bind(until, me, now, who),
        tell("suspended", until ? String(until) : null),
      ] : [],
      // nothing wrong with it, so there's no reason to hold on to a copy
      ...!remove && suspend === undefined && found ? [db.prepare("DELETE FROM evidence WHERE kind = ?1 AND target = ?2 AND created >= (SELECT min(created) FROM reports WHERE kind = ?1 AND target = ?2 AND closed IS NULL)").bind(kind, target)] : [],
      ...held && !remove && !waiting ? [db.prepare(`UPDATE programs SET ${show} WHERE id = ? AND held = 1`).bind(target)] : [],
      ...waiting ? [] : [db.prepare("DELETE FROM votes WHERE kind = ? AND target = ?").bind(kind === "person" ? "account" : kind, target),
      db.prepare("UPDATE reports SET closed = ?, closed_by = ?, outcome = ? WHERE kind = ? AND target = ? AND closed IS NULL").bind(now, me, remove ? "removed" : "kept", kind, target),
      ...remove && thing ? gone[kind] ?? [db.prepare(`DELETE FROM ${thing.table} WHERE id = ?`).bind(target)] : []],
    ];
    if (held && !remove && !waiting) await allFine(db, target);
    if (work.length) await db.batch(work); // a vote that's still waiting has nothing else to do
    if (remove || lock) poke(who);
    if (at) at.program ? pokeTalk("program", at.program) : at.post ? pokeTalk("post", at.post) : pokeTalk("lesson", at.lesson);
    if (held && !remove && !waiting) checkSoon(db, target); // it might have been saved while it was hidden
    res.json({ waiting, ...block && { blocked: !!network } });
  });

  // who can't comment or post yet
  router.get("/new-people", async (req, res) => {
    if (!await moderator(req)) return void res.status(403).json({ error: "Only moderators can see this." });
    const { results } = await db.prepare(`SELECT id, name, nick, joined, ${talksAt("?1")} AS talksAt, (SELECT count(*) FROM programs WHERE owner = people.id AND private = 0) AS programs FROM people
      WHERE ${talksAt("?1")} IS NOT NULL AND id NOT IN (SELECT person FROM suspensions WHERE until IS NULL OR until > ?1) ORDER BY joined DESC LIMIT 100`).bind(Date.now()).all();
    res.json(results);
  });
  router.post("/new-people/:id", async (req, res) => {
    const me = await moderator(req), { id } = req.params;
    if (!me || me === id) return void res.status(403).json({ error: me ? "Another moderator has to handle this one." : "Only moderators can do that." });
    const { meta } = await db.prepare("UPDATE people SET approved = 1 WHERE id = ? AND approved = 0").bind(id).run();
    if (!meta.changes) return void res.status(409).json({ error: "Someone already dealt with this." });
    res.json({});
  });

  router.get("/suspensions", async (req, res) => {
    if (!await moderator(req)) return void res.status(403).json({ error: "Only moderators can see this." });
    const { results } = await db.prepare(`SELECT o.id, o.name, o.nick, ${linksOf("o.id")} AS links, s.until, (SELECT name FROM people WHERE id = s.by) AS by, (SELECT until FROM blocked_networks WHERE person = o.id AND until > ?1) AS blocked, ${voters("'lift'", "o.id")} AS lift, ${voters("'suspend'", "o.id")} AS forever,
      (SELECT count(*) FROM notes WHERE kind = 'person' AND target = o.id) AS notes FROM suspensions s JOIN people o ON o.id = s.person WHERE s.until IS NULL OR s.until > ?1 ORDER BY s.created DESC`).bind(Date.now()).all<{ lift: string; forever: string; links: string }>();
    res.json(results.map(r => ({ ...r, links: JSON.parse(r.links), lift: JSON.parse(r.lift), forever: JSON.parse(r.forever) })));
  });

  // lift ends it, forever makes it last until it's lifted. You can end one you gave by yourself, unless it's forever
  router.post("/suspensions/:id", async (req, res) => {
    const me = await moderator(req), { id } = req.params, { action, yes } = req.body ?? {};
    if (!me || me === id) return void res.status(403).json({ error: me ? "Another moderator has to handle this one." : "Only moderators can do that." });
    if (!["lift", "forever"].includes(action) || typeof yes !== "boolean") return void res.status(400).json({ error: "That request doesn't look right." });
    const now = Date.now(), lift = action === "lift";
    const s = await db.prepare("SELECT until, by FROM suspensions WHERE person = ? AND (until IS NULL OR until > ?)").bind(id, now).first<{ until: number | null; by: string | null }>();
    if (!s || !lift && s.until === null) return void res.status(409).json({ error: "Someone already dealt with this." });
    const enough = await vote(db, lift ? "lift" : "suspend", id, me, yes);
    if (yes && (enough || lift && s.until !== null && s.by === me)) await db.batch([
      ...lift ? [db.prepare("DELETE FROM suspensions WHERE person = ?").bind(id), db.prepare("DELETE FROM blocked_networks WHERE person = ?").bind(id)] : [
        db.prepare("UPDATE suspensions SET until = NULL WHERE person = ?").bind(id),
        db.prepare("INSERT INTO removals (person, kind, created) VALUES (?, 'suspended', ?)").bind(id, now),
      ],
      db.prepare("DELETE FROM votes WHERE kind IN ('suspend', 'lift') AND target = ?").bind(id),
    ]);
    if (yes && !lift) poke(id);
    res.json({});
  });

  return router;
}
