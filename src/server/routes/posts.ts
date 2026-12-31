// News posts. Their comments are in comments.ts
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request } from "express";
import { counts, devProblem, effectOf, mention, report, talksAt, tooNew, linked, yourOther } from "../things.ts";
import { badText, flag, textFrom } from "./comments.ts";
import { img, type } from "./programs.ts";

/** Which programs a post can have: a team's posts get the team's, and yours get the ones you're a collaborator on */
const canPost = (program: string, person: string, team: string) => `iif(${team} IS NULL, EXISTS (SELECT 1 FROM developers WHERE program = ${program} AND person = ${person}),
  EXISTS (SELECT 1 FROM team_programs WHERE team = ${team} AND program = ${program})) AND ${program} IN (SELECT id FROM programs WHERE private = 0)`;

export function posts(db: D1Database, userId: (req: Request) => Promise<string | undefined>, really?: (req: Request) => Promise<string | undefined>) {
  const router = Router();

  // post and comment are for links to one that's too old to be in here
  // the newest 300 from you, people and teams you follow, your teams and the site. With ?team it's that team's newest 30, and ?by is one person's, newest or ?sort=top first
  router.get("/", async (req, res) => {
    const which = req.query.by ? "SELECT id FROM posts WHERE author = (SELECT id FROM people WHERE name = ?5)"
      : req.query.team ? "SELECT id FROM posts WHERE team = (SELECT id FROM teams WHERE name = ?4)"
      : `SELECT id FROM (SELECT id, created FROM posts WHERE from_site = 1 OR author IN (SELECT ?1 UNION ALL SELECT follows FROM follows WHERE person = ?1)
        OR team IN (SELECT team FROM team_members WHERE person = ?1 UNION ALL SELECT team FROM team_follows WHERE person = ?1) ORDER BY created DESC LIMIT 300)`;
    const { results } = await db.prepare(`
      SELECT w.id, w.text, w.created, w.edited, o.name AS by, o.nick AS byNick, ${effectOf("o")} AS byEffect, w.id = (SELECT post FROM comments WHERE id = ?3) AS linked,
        (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img,
        p.id AS program, p.name AS programName, ${img.replace("AS img", "AS programImg")}, ${type.replace("AS type", "AS programType")}, (SELECT name FROM people WHERE id = p.owner) AS programBy, (SELECT nick FROM people WHERE id = p.owner) AS programNick,
        (SELECT count(*) FROM comments WHERE post = w.id AND deleted = 0) AS count,
        (SELECT count(*) FROM post_votes WHERE post = w.id AND vote = 1 AND person <> ?1 AND ${counts("post_votes.person")}) AS up,
        (SELECT count(*) FROM post_votes WHERE post = w.id AND vote = -1 AND person <> ?1 AND ${counts("post_votes.person")}) AS down,
        (SELECT vote FROM post_votes WHERE post = w.id AND person = ?1) AS vote,
        EXISTS (SELECT 1 FROM muted_posts WHERE post = w.id AND person = ?1) AS muted,
        coalesce((SELECT 1 + best FROM follows WHERE person = ?1 AND follows = w.author), 0) AS you,
        coalesce((SELECT 1 + best FROM follows WHERE person = w.author AND follows = ?1), 0) AS them,
        (SELECT name FROM teams WHERE id = w.team) AS team
      FROM posts w JOIN people o ON o.id = w.author LEFT JOIN programs p ON p.id = w.program AND p.private = 0
      WHERE w.id IN (?2, (SELECT post FROM comments WHERE id = ?3)) OR w.id IN (${which})
        AND NOT EXISTS (SELECT 1 FROM hidden_posts WHERE post = w.id AND person = ?1)
        AND NOT EXISTS (SELECT 1 FROM reports WHERE kind = 'post' AND target = CAST(w.id AS TEXT) AND person = ?1 AND closed IS NULL)
        AND (w.from_site OR NOT EXISTS (SELECT 1 FROM blocks WHERE person = ?1 AND blocked = w.author))
      ORDER BY ${req.query.sort === "top" ? `(SELECT coalesce(sum(vote), 0) FROM post_votes WHERE post = w.id AND ${counts("post_votes.person")}) DESC,` : ""} w.created DESC LIMIT CASE WHEN ?5 <> '' THEN 300 WHEN ?4 <> '' THEN 30 ELSE -1 END`).bind(await userId(req) ?? "", Number(req.query.post) || 0, Number(req.query.comment) || 0, String(req.query.team ?? ""), String(req.query.by ?? "")).all();
    res.json(results);
  });

  // what people and teams you follow did in the last 30 days, without what you turned off
  router.get("/activity", async (req, res) => {
    const near = "(SELECT follows FROM follows WHERE person = ?1)";
    const { results } = await db.prepare(`
      SELECT a.kind, a.at, o.name AS by, o.nick AS byNick, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS byImg, p.id, p.name, ${img}, ${type}, w.name AS person, w.nick AS personNick, t.name AS team
      FROM (
        SELECT iif(is_fork, 'fork', 'program') AS kind, created AS at, owner AS who, id AS program, NULL AS person, NULL AS team FROM programs WHERE private = 0 AND owner IN ${near}
        UNION ALL
        SELECT 'follow', created, person, NULL, follows, NULL FROM follows WHERE person IN ${near} AND follows <> ?1 AND NOT EXISTS (SELECT 1 FROM blocks WHERE person IN (?1, follows) AND blocked IN (?1, follows))
        UNION ALL
        SELECT 'team', joined, person, NULL, NULL, team FROM team_members WHERE person IN ${near}
        UNION ALL
        SELECT 'team-program', x.added, y.owner, y.id, NULL, x.team FROM team_programs x JOIN programs y ON y.id = x.program AND y.private = 0 AND y.owner <> ?1
          WHERE x.team IN (SELECT team FROM team_follows WHERE person = ?1 UNION SELECT team FROM team_members WHERE person = ?1)
      ) a JOIN people o ON o.id = a.who LEFT JOIN programs p ON p.id = a.program LEFT JOIN people w ON w.id = a.person LEFT JOIN teams t ON t.id = a.team
      WHERE a.at > ?2 AND a.kind NOT IN (SELECT value FROM json_each((SELECT news_off FROM people WHERE id = ?1))) AND a.who NOT IN (SELECT blocked FROM blocks WHERE person = ?1)
      ORDER BY a.at DESC LIMIT 100`).bind(await userId(req) ?? "", Date.now() - 30 * 86400000).all();
    res.json(results);
  });

  router.post("/", async (req, res) => {
    const person = await userId(req);
    if (!person) return void res.status(401).json({ error: "Sign in to post." });
    const text = textFrom(req.body?.text), program = typeof req.body?.program === "string" ? req.body.program : null, now = Date.now();
    if (!text) return void res.status(400).json({ error: badText("Posts") });
    const who = await db.prepare(`SELECT (SELECT count(*) FROM posts WHERE author = people.id AND created > ?2 - 60000) AS lately, ${talksAt("?2")} AS wait FROM people WHERE id = ?1`).bind(person, now).first<{ lately: number; wait: number | null }>();
    if (!who) return void res.status(403).json({ error: "Pick a username first." });
    if (who.wait) return void res.status(403).json({ error: tooNew });
    if (who.lately >= 3) return void res.status(429).json({ error: "Too many posts. Wait a minute, then try again." });
    const { team } = req.body;
    const as = team === undefined ? null : await db.prepare("SELECT t.id FROM teams t JOIN team_members m ON m.team = t.id WHERE t.name = ? AND m.person = ? AND m.role IN ('leader', 'captain')").bind(String(team), person).first<{ id: number }>();
    if (team !== undefined && !as) return void res.status(403).json({ error: "Only the leader and captains can post as the team." });
    // only the runthisthing account has the Dev page, so everything it posts is official
    const made = await db.prepare(`INSERT INTO posts (author, program, text, created, team, from_site, wrote) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
      WHERE ?2 IS NULL OR ${canPost("?2", "?1", "?5")} RETURNING id, created, (SELECT ${effectOf("o")} FROM people o WHERE o.id = posts.author) AS byEffect`).bind(person, program, text, now, as?.id ?? null, +(!as && !await devProblem(db, person)), await really?.(req) ?? null).first();
    if (!made) return void res.status(403).json({ error: as ? "You can only add the team's programs." : "You can only add public programs you're a collaborator on." });
    await mention(db, "post", made.id, text);
    res.status(201).json({ ...made, text });
  });

  // changes one thing at a time, but text can bring a new program
  router.patch("/:id", async (req, res) => {
    const { text, program, vote, muted, hidden } = req.body ?? {}, person = await userId(req) ?? "";
    const run = async (sql: string, ...more: (string | number | null)[]) => (await db.prepare(sql).bind(req.params.id, person, ...more).run()).meta.changes > 0;
    const real = "FROM posts w JOIN people o ON o.id = ?2 WHERE w.id = ?1";
    const put = async (table: "muted_posts" | "hidden_posts", on: boolean) => on
      ? run(`INSERT INTO ${table} (person, post) SELECT o.id, w.id ${real} ON CONFLICT DO UPDATE SET post = excluded.post`)
      : (await run(`DELETE FROM ${table} WHERE post = ?1 AND person = ?2`), true);

    let done: boolean;
    if (text !== undefined) {
      if (!textFrom(text)) return void res.status(400).json({ error: badText("Posts") });
      if (program !== undefined && program !== null && typeof program !== "string") return void res.status(400).json({ error: "That request doesn't look right." });
      // null takes the program off. One that's already on it can stay, even if you aren't a developer on it anymore
      done = await run(`UPDATE posts SET text = ?3, edited = ?4, program = iif(?5, ?6, program) WHERE id = ?1 AND author = ?2
        AND (?6 IS NULL OR ?6 = program OR ${canPost("?6", "?2", "posts.team")})`, textFrom(text)!, Date.now(), +(program !== undefined), program ?? null);
    } else if (flag(muted)) done = await put("muted_posts", muted);
    else if (flag(hidden)) done = await put("hidden_posts", hidden);
    else if (vote === 1 || vote === -1) {
      if (await db.prepare(`SELECT 1 FROM posts w WHERE id = ?1 AND ${linked("w.author", "?2")}`).bind(req.params.id, person).first()) return void res.status(403).json({ error: yourOther });
      done = await run(`INSERT INTO post_votes (post, person, vote) SELECT w.id, o.id, ?3 ${real} AND w.author <> ?2 ON CONFLICT DO UPDATE SET vote = excluded.vote`, vote);
    } else if (vote === 0) {
      await run("DELETE FROM post_votes WHERE post = ?1 AND person = ?2");
      done = true;
    } else return void res.status(400).json({ error: "That request doesn't look right." });

    if (!done) return void res.status(403).json({ error: "You can't do that. It might have been deleted." });
    if (text !== undefined) await mention(db, "post", req.params.id, textFrom(text));
    res.json(text === undefined ? {} : { text: textFrom(text) });
  });

  router.delete("/:id", async (req, res) => {
    const { meta } = await db.prepare("DELETE FROM posts WHERE id = ? AND author = ?").bind(req.params.id, await userId(req) ?? "").run();
    if (!meta.changes) return void res.status(403).json({ error: "You can't delete that. It might be gone already." });
    res.json({});
  });

  router.post("/:id/report", async (req, res) => {
    await report(db, res, "post", req.params.id, await userId(req), req.body);
  });

  return router;
}
