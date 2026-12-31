// Profiles, and who's signed in
import type { D1Database } from "@cloudflare/workers-types";
import { createHash, randomBytes } from "node:crypto";
import { Router, type Request } from "express";
import type { Email } from "../email.ts";
import { canTurnOff, newsKinds } from "../../noteKinds.ts";
import { poke } from "../live.ts";
import { counts, effectOf, isHere, moderators, onlineTo, report, talksAt, things } from "../things.ts";
import { unread } from "./notifications.ts";
import { by, canSee, card, has, hidden, img, newImg, searchFrom, type } from "./programs.ts";
import { yourTeams } from "./teams.ts";
import { nameRule } from "../../address.ts";
import { terms } from "../../terms.ts";
import { colorsFrom } from "../../colors.ts";
import { effectIn, isBeta, isLook } from "../../effects.ts";
import { badName, clean, isBad } from "../words.ts";

const reserved = /^(admin|administrator|mod|moderator|staff|support|system|official|rtt|runthisthing|lowarc)$/i;

const usernameError = (name: unknown) => typeof name !== "string" || !nameRule.test(name) ? "Usernames are 2 to 30 letters, numbers, - and _, and start and end with a letter or number."
  : reserved.test(name) ? "That username is taken." : isBad(name) ? badName : "";

export const cleanBio = (bio: unknown = "") => typeof bio === "string" && bio.length <= 200 ? clean(bio.trim()) : undefined;

/** Any language and emoji, but nothing that's invisible, flips the text around it, or piles up marks */
const nickFrom = (nick: unknown) => {
  if (typeof nick !== "string") return;
  const nice = nick.normalize().trim().replace(/\s+/g, " ");
  const ok = [...nice].length <= 30 && /(?!\p{DI})[\p{L}\p{N}\p{P}\p{S}]/u.test(nice) && !/[\p{Cc}\p{Cs}\p{Co}\u200e\u200f\u202a-\u202e\u2066-\u2069]|\p{M}{4}/u.test(nice) && !reserved.test(nice) && !isBad(nice);
  return !nice || ok ? nice : undefined;
};

type Setup = { site: string; send: (to: string, email: Email) => Promise<void>; accounts?: (req: Request) => Promise<{ accounts: unknown[]; switched: boolean }>; real?: (req: Request) => Promise<string | undefined> };

// who made the thing in a report, so moderators don't get a badge for ones about them
const madeBy = `CASE r.kind ${Object.entries(things).map(([kind, t]) => `WHEN '${kind}' THEN (SELECT ${t.who} FROM ${t.table} x WHERE ${t.where.replace("?1", "r.target")})`).join(" ")} END`;

export function people(db: D1Database, userId: (req: Request) => Promise<string | undefined>, { site, send, accounts, real = userId }: Setup) {
  const router = Router();

  router.get("/me", async (req, res) => {
    const id = await userId(req);
    if (!id) return void res.json({ signedIn: false });
    const [person, { results: programs }, news, old, others] = await Promise.all([db.prepare(`SELECT name, nick, colors, notes_off AS notesOff, news_off AS newsOff, online IS NOT NULL AS showsOnline, ${talksAt("?2")} AS talksAt, paid > ?2 AS paid, iif(paid > ?2 AND paid < 8640000000000000 AND subscription IS NULL, paid, NULL) AS until, customer IS NOT NULL AS billing, (SELECT ${newImg} FROM programs p WHERE p.id = people.picture) AS img, EXISTS (SELECT 1 FROM devs WHERE person = people.id) AS dev, (SELECT name FROM people JOIN moderators ON person = id WHERE id = ?3) AS moderator, people.id IN ${moderators} AS modLook, (SELECT twoFactorEnabled FROM "user" WHERE id = ?3) = 1 AS twoStep,
      iif(?3 IN (SELECT person FROM moderators), (SELECT count(*) FROM (SELECT DISTINCT kind, target FROM reports WHERE closed IS NULL) r WHERE ${madeBy} IS NOT ?3)
        + (SELECT count(*) FROM username_requests r WHERE closed IS NULL AND approved IS NULL AND ?3 NOT IN (person, owner) AND NOT EXISTS (SELECT 1 FROM votes WHERE kind = 'username' AND target = CAST(r.id AS TEXT) AND person = ?3)), 0) AS reports FROM people WHERE id = ?1`).bind(id, Date.now(), await real(req) ?? "").first(),
      db.prepare(`SELECT p.id, p.name, ${hidden}, ${img}, ${type}, ${by} FROM programs p WHERE p.id IN (SELECT program FROM developers WHERE person = ?) ORDER BY p.updated DESC`).bind(id).all(),
      unread(db, id),
      db.prepare(`SELECT 1 FROM "user" WHERE id = ? AND terms IS NOT ?`).bind(id, terms).first(),
      accounts?.(req),
      isHere(db, id),
      db.prepare(`UPDATE "user" SET active = ?2 WHERE id = ?1 AND (coalesce(active, 0) < ?2 - 86400000 OR active < (SELECT max(approved) FROM username_requests WHERE owner = ?1 AND closed IS NULL))`).bind(id, Date.now()).run()]);
    const agree = old ? true : undefined; // they have to agree to the new Terms
    res.json(person ? { signedIn: true, agree, ...person, programs, unread: news, ...others } : { signedIn: true, agree });
  });

  router.post("/me/agree", async (req, res) => {
    const id = await userId(req);
    if (!id) return void res.status(401).json({ error: "Sign in first." });
    if (req.body?.terms !== terms) return void res.status(409).json({ error: "Reload the page, then try again." }); // an old tab
    await db.prepare(`UPDATE "user" SET terms = ? WHERE id = ?`).bind(terms, id).run();
    res.json({});
  });

  for (const [what, kinds] of [["notes", canTurnOff], ["news", Object.keys(newsKinds)]] as const) router.put("/me/" + what, async (req, res) => {
    const id = await userId(req), { off } = req.body ?? {};
    if (!id) return void res.status(401).json({ error: "Sign in first." });
    if (!Array.isArray(off) || new Set(off).size < off.length || off.some(kind => !kinds.includes(kind))) return void res.status(400).json({ error: "That request doesn't look right." });
    await db.prepare(`UPDATE people SET ${what}_off = ? WHERE id = ?`).bind(JSON.stringify(off), id).run();
    res.json({});
  });

  router.put("/me/online", async (req, res) => {
    const id = await userId(req), { on } = req.body ?? {};
    if (!id) return void res.status(401).json({ error: "Sign in first." });
    if (typeof on !== "boolean") return void res.status(400).json({ error: "That request doesn't look right." });
    await db.prepare("UPDATE people SET online = iif(?2, coalesce(online, 0), NULL) WHERE id = ?1").bind(id, +on).run();
    res.json({});
  });

  // who you blocked and the posts you hid
  router.get("/me/hidden", async (req, res) => {
    const me = await userId(req) ?? "";
    const [{ results: people }, { results: posts }] = await Promise.all([
      db.prepare(`SELECT o.name, o.nick, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img FROM blocks b JOIN people o ON o.id = b.blocked WHERE b.person = ? ORDER BY o.name`).bind(me).all(),
      db.prepare("SELECT w.id, w.text, w.created, o.name AS by, o.nick AS byNick FROM hidden_posts h JOIN posts w ON w.id = h.post JOIN people o ON o.id = w.author WHERE h.person = ? ORDER BY w.created DESC").bind(me).all(),
    ]);
    res.json({ people, posts });
  });

  router.put("/me/colors", async (req, res) => {
    const id = await userId(req), colors = colorsFrom(req.body?.colors);
    if (!id) return void res.status(401).json({ error: "Sign in first." });
    if (!colors) return void res.status(400).json({ error: "That request doesn't look right." });
    const { meta } = await db.prepare("UPDATE people SET colors = ? WHERE id = ?").bind(colors, id).run();
    if (!meta.changes) return void res.status(403).json({ error: "Pick a username first." });
    res.json({});
  });

  const taken = { error: "That username is taken." };
  // the username only counts the first time. After that it takes an email, below
  router.put("/me", async (req, res) => {
    const id = await userId(req);
    if (!id) return void res.status(401).json({ error: "Sign in first." });
    const { name, picture, banner, effect } = req.body ?? {}, bio = cleanBio(req.body?.bio);
    // the site's own account is the only one that can use its name
    const nick = nickFrom(req.body?.nick ?? "") ?? (req.body.nick === "RunThisThing" && await db.prepare("SELECT 1 FROM people WHERE id = ? AND name = 'runthisthing'").bind(id).first() ? "RunThisThing" : undefined);
    const first = !await db.prepare("SELECT 1 FROM people WHERE id = ?").bind(id).first(), problem = first ? usernameError(name) : "";
    if (problem) return void res.status(400).json({ error: problem });
    if (nick === undefined) return void res.status(400).json({ error: "That nickname doesn't work. Try another." });
    if (bio === undefined) return void res.status(400).json({ error: "That bio is too long." });
    if (effect && !isLook(effect)) return void res.status(400).json({ error: "That request doesn't look right." });
    const now = Date.now(), beta = isBeta(now), had = effect && await db.prepare("SELECT joined FROM people WHERE id = ? AND paid > ?").bind(id, now).first<{ joined: number }>();
    if (effect && !had) return void res.status(403).json({ error: "Upgrade to use nickname colors and effects." });
    if (effect && effectIn(effect) === "beta" && !isBeta(had!.joined)) return void res.status(403).json({ error: "Only beta testers can use that effect." });
    if (effect && effectIn(effect) === "mod" && !await db.prepare(`SELECT 1 WHERE ? IN ${moderators}`).bind(id).first()) return void res.status(403).json({ error: "Only moderators can use that effect." });
    if (first && await db.prepare("SELECT 1 FROM teams WHERE name = ?").bind(name).first()) return void res.status(409).json(taken);
    try {
      const { meta } = await db.prepare("UPDATE people SET nick = ?, bio = ? WHERE id = ?").bind(nick, bio, id).run();
      if (!meta.changes) await db.prepare("INSERT INTO people (id, name, nick, bio, joined, paid, promo) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, name, nick, bio, now, beta ? 8640000000000000 : 0, beta ? "beta tester" : null).run();
    } catch (error) {
      if (!String(error).includes("UNIQUE")) throw error;
      return void res.status(409).json(taken);
    }
    if (typeof effect === "string") await db.prepare("UPDATE people SET effect = ? WHERE id = ?").bind(effect, id).run();
    for (const [column, program] of [["picture", picture], ["banner", banner]]) {
      if (typeof program !== "string") continue;
      await db.prepare(`UPDATE people SET ${column} = (SELECT p.id FROM programs p WHERE p.id = ?2 AND p.private = 0 AND p.thumb IS NOT NULL
        AND (p.id = people.${column} OR EXISTS (SELECT 1 FROM developers WHERE program = p.id AND person = ?1))) WHERE id = ?1`).bind(id, program).run();
    }
    res.json({ nick, bio });
  });

  const hash = (token: unknown) => createHash("sha256").update(String(token)).digest("hex");
  router.post("/username", async (req, res) => {
    const id = await userId(req), name = req.body?.name, problem = usernameError(name);
    if (problem) return void res.status(400).json({ error: problem });
    const me = await db.prepare(`SELECT u.email, o.name, (SELECT count(*) FROM verification WHERE identifier = 'username:' || o.id AND expiresAt > ?2) AS sent,
      EXISTS (SELECT 1 FROM people WHERE name = ?3 AND id <> o.id UNION SELECT 1 FROM teams WHERE name = ?3) AS taken FROM people o JOIN "user" u ON u.id = o.id WHERE o.id = ?1`)
      .bind(id ?? "", new Date().toISOString(), name).first<{ email: string; name: string; sent: number; taken: number }>();
    if (!me) return void res.status(401).json({ error: "Sign in first." });
    if (me.taken) return void res.status(409).json(taken);
    if (me.name === name) return void res.status(400).json({ error: "That's your username now." });
    if (me.sent >= 3) return void res.status(429).json({ error: "That's a lot of emails. Try again in an hour." });
    const token = randomBytes(32).toString("hex"), now = Date.now(), at = new Date(now).toISOString();
    await db.prepare("INSERT INTO verification (id, identifier, value, expiresAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(hash(token), "username:" + id, name, new Date(now + 3600000).toISOString(), at, at).run();
    await send(me.email, {
      subject: "Change your username?", before: `Change your RunThisThing username from ${me.name} to ${name}. Old links to your profile will stop working, and anything people saved in your programs starts over.`,
      button: "Change My Username", url: `${site}/settings?username=${token}`, after: "If it wasn't you, ignore it and change your password.",
    });
    res.json({});
  });

  // works signed out too, since the email could be open somewhere else
  router.post("/username/confirm", async (req, res) => {
    const id = hash(req.body?.token), now = Date.now();
    const asked = await db.prepare("SELECT identifier, value FROM verification WHERE id = ? AND identifier LIKE 'username:%' AND expiresAt > ?").bind(id, new Date(now).toISOString()).first<{ identifier: string; value: string }>();
    const old = { error: "That link doesn't work anymore." };
    if (!asked) return void res.status(403).json(old);
    try {
      const [done] = await db.batch([
        db.prepare("UPDATE people SET name = ?1 WHERE id = ?2 AND EXISTS (SELECT 1 FROM verification WHERE id = ?3) AND NOT EXISTS (SELECT 1 FROM teams WHERE name = ?1) AND NOT EXISTS (SELECT 1 FROM suspensions WHERE person = ?2 AND (until IS NULL OR until > ?4))")
          .bind(asked.value, asked.identifier.slice(9), id, now),
        db.prepare("DELETE FROM verification WHERE identifier = ?").bind(asked.identifier),
      ]);
      if (!done!.meta.changes) return void res.status(403).json(old);
    } catch (error) {
      if (!String(error).includes("UNIQUE")) throw error;
      return void res.status(409).json(taken);
    }
    res.json({ name: asked.value });
  });

  // you and them are how much the viewer and each person follow each other: 0, 1, or 2 for best friends
  // exact username first, then the shortest
  // teams are in here too. With ?invite it's only people, without anyone you blocked or who blocked you
  router.get("/people", async (req, res) => {
    const q = searchFrom(req.query.q);
    if (!q) return void res.json([]);
    const { results } = await db.prepare(`
      SELECT * FROM (SELECT name, nick, bio, (SELECT ${img} FROM programs p WHERE p.id = people.picture) AS img, 0 AS team FROM people
      WHERE (${has("name", "?1")} OR ${has("nick", "?1")}) AND NOT EXISTS (SELECT 1 FROM blocks WHERE person IN (?2, people.id) AND blocked IN (?2, people.id))
      UNION ALL SELECT name, '', bio, (SELECT ${img} FROM programs p WHERE p.id = teams.picture), 1 FROM teams WHERE ${has("name", "?1")} AND ?3)
      ORDER BY name = ?1 COLLATE NOCASE DESC, nick = ?1 COLLATE NOCASE DESC, length(name), name LIMIT 20`).bind(q, req.query.invite === undefined ? "" : await userId(req) ?? "", +(req.query.invite === undefined)).all();
    res.json(results);
  });

  router.get("/people/:name/card", async (req, res) => {
    const who = await db.prepare(`SELECT name, nick, bio, ${effectOf("people")} AS effect, (SELECT ${img} FROM programs p WHERE p.id = people.picture) AS img, ${onlineTo("people", "?2")} AS online FROM people WHERE name = ?1`).bind(req.params.name, await userId(req) ?? "").first();
    if (!who) return void res.status(404).json({ error: "Nobody has that username." });
    res.set("Cache-Control", "private, max-age=60").json(who);
  });

  router.get("/people/:name/comments", async (req, res) => {
    const page = Math.max(0, Math.min(1e6, Math.trunc(Number(req.query.page)) || 0));
    const { results } = await db.prepare(`
      SELECT c.id, c.text, c.created, c.edited, c.parent IS NOT NULL AS reply, c.program, c.lesson, p.name AS programName, a.name AS postBy, a.nick AS postNick,
        1 + (SELECT coalesce(sum(vote), 0) FROM comment_votes WHERE comment = c.id AND ${counts("comment_votes.person")}) AS score
      FROM comments c LEFT JOIN programs p ON p.id = c.program LEFT JOIN posts w ON w.id = c.post LEFT JOIN people a ON a.id = w.author
      WHERE c.author = (SELECT id FROM people WHERE name = ?1) AND c.deleted = 0 AND (c.program IS NULL OR EXISTS (SELECT 1 FROM programs x WHERE x.id = c.program AND x.private = 0))
        AND NOT EXISTS (SELECT 1 FROM reports WHERE kind = 'comment' AND target = CAST(c.id AS TEXT) AND person = ?2 AND closed IS NULL)
      ORDER BY ${req.query.sort === "top" ? "score DESC," : ""} c.created DESC, c.id DESC LIMIT 31 OFFSET ?3`).bind(req.params.name, await userId(req) ?? "", page * 30).all();
    res.json({ comments: results.slice(0, 30), more: results.length > 30 });
  });

  router.get("/people/:name", async (req, res) => {
    const viewer = await userId(req) ?? "", who = await db.prepare(`
      SELECT id, name, nick, bio, joined, ${effectOf("people")} AS effect, ${onlineTo("people", "?2")} AS online,
        (SELECT ${newImg} FROM programs p WHERE p.id = people.picture) AS img,
        (SELECT ${newImg} FROM programs p WHERE p.id = people.banner) AS banner,
        (SELECT count(*) FROM posts WHERE author = people.id) AS posts,
        (SELECT count(*) FROM comments c WHERE c.author = people.id AND c.deleted = 0 AND (c.program IS NULL OR EXISTS (SELECT 1 FROM programs x WHERE x.id = c.program AND x.private = 0))) AS comments
      FROM people WHERE name = ?1`).bind(req.params.name, viewer).first<{ id?: string }>();
    if (!who) return void res.status(404).json({ error: "Nobody has that username.", team: !!await db.prepare("SELECT 1 FROM teams WHERE name = ?").bind(req.params.name).first() });
    const [{ results: programs }, { results: related }, blocked, reported, { results: teams }, { results: followedTeams }] = await Promise.all([
      db.prepare(`SELECT ${card}, p.is_fork AS isFork, d.pinned FROM programs p JOIN developers d ON d.program = p.id WHERE d.person = ?1 AND ${canSee("?2")} ORDER BY p.updated DESC`).bind(who.id!, viewer).all(),
      // TODO: page these once someone has thousands
      db.prepare(`
      SELECT o.name, o.nick, o.bio, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img, ${onlineTo("o", "?2")} AS online,
        EXISTS (SELECT 1 FROM follows WHERE person = ?1 AND follows = o.id) AS followed,
        EXISTS (SELECT 1 FROM follows WHERE person = o.id AND follows = ?1) AS follower,
        coalesce((SELECT 1 + best FROM follows WHERE person = ?2 AND follows = o.id), 0) AS you,
        coalesce((SELECT 1 + best FROM follows WHERE person = o.id AND follows = ?2), 0) AS them
      FROM people o WHERE o.id IN (SELECT follows FROM follows WHERE person = ?1 UNION SELECT person FROM follows WHERE follows = ?1 UNION SELECT ?1)
      ORDER BY o.name LIMIT 3000`).bind(who.id!, viewer).all<{ name: string; nick: string; bio: string; img: string; online: number; followed: number; follower: number; you: number; them: number }>(),
      db.prepare("SELECT 1 FROM blocks WHERE person = ? AND blocked = ?").bind(viewer, who.id!).first(),
      db.prepare("SELECT 1 FROM reports WHERE kind = 'person' AND target = ? AND person = ? AND closed IS NULL").bind(who.id!, viewer).first(),
      db.prepare(yourTeams).bind(who.id!).all(),
      db.prepare(`SELECT t.name, t.bio, (SELECT ${img} FROM programs p WHERE p.id = t.picture) AS img, EXISTS (SELECT 1 FROM team_follows WHERE team = t.id AND person = ?2) AS you
        FROM team_follows f JOIN teams t ON t.id = f.team WHERE f.person = ?1 ORDER BY t.name LIMIT 3000`).bind(who.id!, viewer).all(),
    ]);
    delete who.id;
    const names = (keep: (p: typeof related[0]) => unknown) => related.filter(keep).map(p => p.name);
    res.json({
      who, programs, teams, followedTeams, blocked: !!blocked, reported: !!reported,
      people: related.map(({ name, nick, bio, img, online }) => ({ name, nick, bio, img, online })),
      lists: { following: names(p => p.followed), followers: names(p => p.follower), friends: names(p => p.followed && p.follower) },
      bonds: Object.fromEntries(related.filter(p => p.you || p.them).map(p => [p.name, { you: p.you, them: p.them }])),
    });
  });

  // 0 unfollows, 1 follows, 2 is best friends and needs them to follow you back.
  // Anything less than best ends it for them too
  router.put("/people/:name/follow", async (req, res) => {
    const me = await userId(req), level = req.body?.level;
    if (!me) return void res.status(401).json({ error: "Sign in to follow people." });
    if (![0, 1, 2].includes(level)) return void res.status(400).json({ error: "That request doesn't look right." });
    const them = await db.prepare("SELECT id FROM people WHERE name = ?").bind(req.params.name).first<{ id: string }>();
    if (!them) return void res.status(404).json({ error: "Nobody has that username." });
    if (them.id === me) return void res.status(400).json({ error: "You can't follow yourself." });
    const [done] = await db.batch([
      level ? db.prepare(`INSERT INTO follows (person, follows, best) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM people WHERE id = ?1)
          AND NOT EXISTS (SELECT 1 FROM blocks WHERE person IN (?1, ?2) AND blocked IN (?1, ?2))
          AND (?3 = 0 OR EXISTS (SELECT 1 FROM follows WHERE person = ?2 AND follows = ?1)) ON CONFLICT DO UPDATE SET best = excluded.best`).bind(me, them.id, level - 1)
        : db.prepare("DELETE FROM follows WHERE person = ? AND follows = ?").bind(me, them.id),
      db.prepare("UPDATE follows SET best = 0 WHERE person = ? AND follows = ? AND ? < 2").bind(them.id, me, level),
    ]);
    if (level && !done!.meta.changes) return void res.status(403).json({ error: level === 2 ? "You have to follow each other first." : "You can't follow them." });
    if (level) poke(them.id);
    res.json({});
  });

  // goes by id, since usernames can change
  router.post("/people/:name/report", async (req, res) => {
    const them = await db.prepare("SELECT id FROM people WHERE name = ?").bind(req.params.name).first<{ id: string }>();
    await report(db, res, "person", them?.id ?? "", await userId(req), req.body);
  });

  // ends following both ways and any invites between you
  router.put("/people/:name/block", async (req, res) => {
    const me = await userId(req);
    if (!me) return void res.status(401).json({ error: "Sign in to block people." });
    const them = await db.prepare("SELECT id FROM people WHERE name = ?").bind(req.params.name).first<{ id: string }>();
    if (!them) return void res.status(404).json({ error: "Nobody has that username." });
    if (them.id === me) return void res.status(400).json({ error: "You can't block yourself." });
    const [done] = await db.batch([
      db.prepare("INSERT INTO blocks (person, blocked) SELECT ?1, ?2 WHERE EXISTS (SELECT 1 FROM people WHERE id = ?1) ON CONFLICT DO UPDATE SET blocked = excluded.blocked").bind(me, them.id),
      db.prepare("DELETE FROM follows WHERE person IN (?1, ?2) AND follows IN (?1, ?2) AND changes() = 1").bind(me, them.id),
      db.prepare("DELETE FROM invites WHERE person IN (?1, ?2) AND program IN (SELECT id FROM programs WHERE owner IN (?1, ?2) AND owner <> invites.person)").bind(me, them.id),
      db.prepare("DELETE FROM team_invites WHERE person IN (?1, ?2) AND team IN (SELECT team FROM team_members WHERE person IN (?1, ?2) AND role <> 'member' AND person <> team_invites.person)").bind(me, them.id),
      db.prepare("DELETE FROM team_requests WHERE person IN (?1, ?2) AND team IN (SELECT team FROM team_members WHERE person IN (?1, ?2) AND role = 'leader' AND person <> team_requests.person)").bind(me, them.id),
      db.prepare("DELETE FROM switchers WHERE account IN (?1, ?2) AND person IN (?1, ?2) AND accepted = 0").bind(me, them.id),
    ]);
    if (!done!.meta.changes) return void res.status(403).json({ error: "Pick a username first." });
    res.json({});
  });

  router.delete("/people/:name/block", async (req, res) => {
    await db.prepare("DELETE FROM blocks WHERE person = ? AND blocked = (SELECT id FROM people WHERE name = ?)").bind(await userId(req) ?? "", req.params.name).run();
    res.json({});
  });

  return router;
}
