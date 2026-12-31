// Comments on programs, posts and lessons: reading, writing, voting, pinning, reporting
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request } from "express";
import { pokeAll, pokeTalk, talkOf } from "../live.ts";
import { counts, effectOf, mention, report, talksAt, tooNew, linked, yourOther } from "../things.ts";
import { clean, typed } from "../words.ts";
import { img, onlyVisible } from "./programs.ts";
import { moderators } from "./reports.ts";

export const flag = (x: unknown) => x === true || x === false;
export const textFrom = (text: unknown) => clean(typed(text, 2000));
export const badText = (what: string) => `${what} are 1 to 2000 letters.`;

// what's different between them. Only programs have developers. team is the teams it's on, and pins is who can pin
const kinds = {
  program: { from: "programs", owner: "p.owner", pins: "?3 = (SELECT owner FROM programs WHERE id = ?2)", team: "SELECT team FROM team_programs WHERE program = comments.program", hears: "SELECT person FROM developers WHERE program = ?1", develops: (program: string) => `EXISTS (SELECT 1 FROM developers WHERE program = ${program} AND person = ?3)` },
  post: { from: "posts", owner: "p.author", pins: "?3 = (SELECT author FROM posts WHERE id = ?2)", team: "SELECT team FROM posts WHERE id = comments.post", hears: "SELECT author AS person FROM posts WHERE id = ?1", develops: () => "0" },
  lesson: { from: "(SELECT ?1 AS id)", owner: "NULL", pins: `?3 IN ${moderators}`, team: "NULL", hears: "", develops: () => "0" },
};

export function comments(db: D1Database, userId: (req: Request) => Promise<string | undefined>, on: keyof typeof kinds, lessons?: () => Promise<string[]>, real = userId) {
  const router = Router();
  const { from, owner, pins, team, hears, develops } = kinds[on];
  // no comments while it's private, not even for its developers. There aren't any private messages on here
  if (on === "program") router.param("on", (req, res, next, id) => onlyVisible(db, async () => undefined)(req, res, next, id));
  // only real ones, or people could talk where nobody would see it
  if (lessons) router.param("on", async (_req, res, next, id) => (await lessons()).includes(id) ? next() : void res.status(404).json({ error: "There's no lesson here." }));
  const badges = `EXISTS (SELECT 1 FROM developers WHERE program = comments.program AND person = comments.author) AS developer,
        EXISTS (SELECT 1 FROM team_members WHERE person = comments.author AND team IN (${team})) AS team`;

  // TODO: load older ones as you scroll. Past 2000, the oldest threads get left out
  router.get("/:on/comments", async (req, res) => {
    const { results } = await db.prepare(`
      SELECT c.id, c.parent, c.text, c.created, c.edited, c.pinned, c.locked, c.deleted, c.help, c.answer, iif(c.deleted, NULL, o.name) AS by, iif(c.deleted, NULL, o.nick) AS byNick, iif(c.deleted, NULL, ${effectOf("o")}) AS byEffect,
        (SELECT ${img} FROM programs p WHERE p.id = o.picture AND NOT c.deleted) AS img,
        (SELECT count(*) FROM comment_votes WHERE comment = c.id AND vote = 1 AND person <> ?2 AND ${counts("comment_votes.person")}) AS up,
        (SELECT count(*) FROM comment_votes WHERE comment = c.id AND vote = -1 AND person <> ?2 AND ${counts("comment_votes.person")}) AS down,
        (SELECT vote FROM comment_votes WHERE comment = c.id AND person = ?2) AS vote,
        EXISTS (SELECT 1 FROM muted_threads WHERE comment = c.id AND person = ?2) AS muted,
        EXISTS (SELECT 1 FROM reports WHERE kind = 'comment' AND target = CAST(c.id AS TEXT) AND person = ?2 AND closed IS NULL) AS reported,
        EXISTS (SELECT 1 FROM blocks WHERE person = ?2 AND blocked = c.author) AS blocked,
        ${badges.replaceAll("comments.", "c.")}
      FROM comments c LEFT JOIN people o ON o.id = c.author LEFT JOIN comments t ON t.id = c.parent
      WHERE c.${on} = ?1 ORDER BY coalesce(t.pinned, c.pinned) DESC, coalesce(c.parent, c.id) DESC, c.id LIMIT 2000`)
      .bind(req.params.on, await userId(req) ?? "").all();
    res.json(results);
  });

  // which room to wait in for new ones, see join in index.ts
  router.get("/:on/comments/live", async (req, res) => {
    const found = await db.prepare(`SELECT id FROM ${from} WHERE id = ?1`).bind(req.params.on).first<{ id: unknown }>();
    if (!found) return void res.status(404).json({ error: "It might have been deleted." });
    res.json({ room: talkOf(on, found.id) });
  });

  router.post("/:on/comments", async (req, res) => {
    const person = await userId(req);
    if (!person) return void res.status(401).json({ error: "Sign in to comment." });
    const text = textFrom(req.body?.text), parent = Number(req.body?.parent) || null, help = req.body?.help === true, now = Date.now();
    if (!text) return void res.status(400).json({ error: badText("Comments") });
    if (help && (parent || on === "post")) return void res.status(400).json({ error: "That request doesn't look right." });
    const who = await db.prepare(`SELECT (SELECT count(*) FROM comments WHERE author = people.id AND created > ?2 - 60000) AS lately, ${talksAt("?2")} AS wait FROM people WHERE id = ?1`).bind(person, now).first<{ lately: number; wait: number | null }>();
    if (!who) return void res.status(403).json({ error: "Pick a username first." });
    if (who.wait) return void res.status(403).json({ error: tooNew });
    if (who.lately >= 10) return void res.status(429).json({ error: "Too many comments. Wait a minute, then try again." });

    const made = await db.prepare(`
      INSERT INTO comments (${on}, parent, author, text, created, help)
      SELECT p.id, t.id, ?3, ?4, ?5, ?6 FROM ${from} p LEFT JOIN comments t ON t.id = ?2 AND t.${on} = p.id AND t.parent IS NULL
      WHERE p.id = ?1 AND (?2 IS NULL OR t.locked = 0 OR t.locked = 1 AND ${develops("p.id")})
        ${on === "program" ? `AND (?6 = 0 OR ${develops("p.id")})` : ""}
        AND NOT EXISTS (SELECT 1 FROM blocks WHERE blocked = ?3 AND person IN (${owner}, t.author)) -- they blocked you
      RETURNING id, created, (SELECT ${effectOf("o")} FROM people o WHERE o.id = comments.author) AS byEffect, ${badges}`).bind(req.params.on, parent, person, text, now, +help).first();
    if (!made) return void res.status(403).json({ error: parent ? "You can't reply here. It might have been deleted." : `You can't comment here. It might have been deleted.` });
    pokeTalk(on, req.params.on);
    await mention(db, "comment", made.id, text);
    const told = parent ? "SELECT author AS person FROM comments WHERE id = ?1 OR parent = ?1" : hears;
    if (told) await pokeAll(db, `SELECT person FROM (${told}) WHERE person <> ?2`, parent ?? req.params.on, person);
    res.status(201).json({ ...made, text });
  });

  // changes one thing at a time
  router.patch("/:on/comments/:id", async (req, res) => {
    const { id } = req.params, person = await userId(req) ?? "";
    const { text, pinned, locked, muted, vote, answer } = req.body ?? {};
    const run = async (sql: string, ...more: (string | number)[]) => (await db.prepare(sql).bind(id, req.params.on, person, ...more).run()).meta.changes > 0;
    const here = `id = ?1 AND ${on} = ?2`, top = `${here} AND deleted = 0 AND parent IS NULL`, named = "EXISTS (SELECT 1 FROM people WHERE id = ?3)";

    let done: boolean;
    if (text !== undefined) {
      if (!textFrom(text)) return void res.status(400).json({ error: badText("Comments") });
      done = await run(`UPDATE comments SET text = ?4, edited = ?5 WHERE ${here} AND deleted = 0 AND author = ?3`, textFrom(text), Date.now());
    } else if (flag(pinned)) {
      const pinner = on === "lesson" ? await real(req) ?? "" : person; // moderators do these
      done = (await db.prepare(`UPDATE comments SET pinned = ?4 WHERE ${top} AND ${pins}`).bind(id, req.params.on, pinner, +pinned).run()).meta.changes > 0;
    } else if (flag(locked)) {
      done = await run(`UPDATE comments SET locked = ?4 WHERE ${top} AND ${develops("?2")}`, +locked);
    } else if (answer !== undefined) { // which reply answered it, or null for none
      const reply = Number(answer) || 0;
      done = await run(`UPDATE comments SET answer = nullif(?4, 0), answered = ?5 WHERE ${top} AND help = 1 AND author = ?3
        AND (?4 = 0 OR EXISTS (SELECT 1 FROM comments r WHERE r.id = ?4 AND r.parent = ?1 AND r.deleted = 0))`, reply, Date.now());
      if (done && reply) await pokeAll(db, "SELECT author AS person FROM comments WHERE id = ? AND author <> ?", reply, person);
    } else if (flag(muted)) {
      const inside = `SELECT ?3, id FROM comments WHERE ${here} AND parent IS NULL AND ${named}`;
      done = muted
        ? await run(`INSERT INTO muted_threads (person, comment) ${inside} ON CONFLICT DO UPDATE SET comment = excluded.comment`)
        : (await run(`DELETE FROM muted_threads WHERE (person, comment) IN (${inside})`), true);
    } else if (vote === 1 || vote === -1) {
      if (await db.prepare(`SELECT 1 FROM comments c WHERE id = ?1 AND ${linked("c.author", "?2")}`).bind(id, person).first()) return void res.status(403).json({ error: yourOther });
      done = await run(`INSERT INTO comment_votes (comment, person, vote) SELECT id, ?3, ?4 FROM comments WHERE ${here} AND deleted = 0 AND author <> ?3 AND ${named}
        ON CONFLICT DO UPDATE SET vote = excluded.vote`, vote);
    } else if (vote === 0) {
      await run(`DELETE FROM comment_votes WHERE comment = (SELECT id FROM comments WHERE ${here}) AND person = ?3`);
      done = true;
    } else return void res.status(400).json({ error: "That request doesn't look right." });

    if (!done) return void res.status(403).json({ error: "You can't do that. It might have been deleted." });
    if (vote === undefined && muted === undefined) pokeTalk(on, req.params.on); // votes would be a lot of loading for one number
    if (text !== undefined) await mention(db, "comment", id, textFrom(text));
    res.json(text === undefined ? {} : { text: textFrom(text) });
  });

  // one with replies leaves a gap, which goes away with its last reply
  router.delete("/:on/comments/:id", async (req, res) => {
    const { id, on: where } = req.params;
    const clear = db.prepare(`DELETE FROM comments WHERE ${on} = ? AND deleted = 1 AND NOT EXISTS (SELECT 1 FROM comments r WHERE r.parent = comments.id)`).bind(where);
    const [gone] = await db.batch([
      db.prepare(`UPDATE comments SET text = '', deleted = 1, pinned = 0 WHERE id = ? AND ${on} = ? AND author = ? AND deleted = 0`).bind(id, where, await userId(req) ?? ""),
      clear, clear, // the second time gets the gap above it
    ]);
    if (!gone!.meta.changes) return void res.status(403).json({ error: "You can't delete that. It might be gone already." });
    pokeTalk(on, where);
    res.json({});
  });

  router.post("/:on/comments/:id/report", async (req, res) => {
    await report(db, res, "comment", req.params.id, await userId(req), req.body);
  });

  return router;
}
