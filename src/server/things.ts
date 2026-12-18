// Everything people can report, and what reporting and moderating need to know about each
import type { D1Database } from "@cloudflare/workers-types";
import type { Response } from "express";
import { saved } from "../reasons.ts";

const number = "x.id = CAST(?1 AS INTEGER)", text = "substr(x.text, 1, 140)";
const jpeg = (program: string) => `(SELECT jpeg FROM thumbnails WHERE program = ${program})`;

// who made it, what to call it when telling them it's gone, and what goes in a locked copy. ?1 is its id
export const things: Record<string, { table: string; where: string; who: string; what: string; copy: string; yours?: string }> = {
  comment: { table: "comments", where: `${number} AND x.deleted = 0`, who: "x.author", what: text, copy: "x.text" },
  post: { table: "posts", where: number, who: "x.author", what: text, copy: "x.text" },
  program: {
    table: "programs", where: "x.id = ?1", who: "x.owner", what: "x.name",
    copy: `json_object('name', x.name, 'files', json((SELECT json_group_object(path, text) FROM files WHERE program = x.id)), 'jpeg', ${jpeg("x.id")})`,
    yours: "EXISTS (SELECT 1 FROM developers WHERE program = x.id AND person = ?2)",
  },
  person: { table: "people", where: "x.id = ?1", who: "x.id", what: "NULL", copy: `json_object('name', x.name, 'nick', x.nick, 'bio', x.bio, 'picture', ${jpeg("x.picture")}, 'banner', ${jpeg("x.banner")})` },
  team: { table: "teams", where: number, who: "(SELECT person FROM team_members WHERE team = x.id AND role = 'leader')", what: "x.name", copy: "json_object('name', x.name, 'bio', x.bio)" },
  suggestion: { table: "suggestions", where: number, who: "x.person", what: "substr(x.note, 1, 140)", copy: "json_object('note', x.note, 'files', json(nullif(x.files, '')))" },
};

/** Saves a locked copy, if it's still there and has an open report. Skips ones that are already saved */
export async function keepCopy(db: D1Database, kind: string, target: string, reason: string | null = null) {
  const { table, where, who, what, copy } = things[kind]!;
  // if it's too big to save whole, at least save who and what
  for (const content of [copy, what]) try {
    return await db.prepare(`
      INSERT INTO evidence (kind, target, person, name, email, sign_ins, content, reason, created)
      SELECT ?2, ?1, w.who, (SELECT name FROM people WHERE id = w.who), (SELECT email FROM "user" WHERE id = w.who),
        (SELECT json_group_array(json_object('ip', ipAddress, 'browser', userAgent, 'at', createdAt)) FROM session WHERE userId = w.who), w.copy,
        coalesce(?3, (SELECT reason FROM reports WHERE kind = ?2 AND target = ?1 AND closed IS NULL GROUP BY reason ORDER BY count(*) DESC LIMIT 1)),
        CAST(unixepoch('subsec') * 1000 AS INTEGER)
      FROM (SELECT ${who} AS who, ${content} AS copy FROM ${table} x WHERE ${where}) w
      WHERE EXISTS (SELECT 1 FROM reports WHERE kind = ?2 AND target = ?1 AND closed IS NULL)
        AND NOT EXISTS (SELECT 1 FROM evidence WHERE kind = ?2 AND target = ?1 AND content IS w.copy)`).bind(target, kind, reason).run();
  } catch (error) { console.error(error); }
}

export async function report(db: D1Database, res: Response, kind: string, target: string, me: string | undefined, body: any) {
  const { reason, details = "" } = body ?? {}, { table, where, who, yours } = things[kind]!;
  if (typeof reason !== "string" || !reason || reason.length > 100 || typeof details !== "string" || details.length > 500) return void res.status(400).json({ error: "Pick what's wrong with it." });
  // each can save a copy, so one person can't fill the database
  if ((await db.prepare("SELECT count(*) AS n FROM reports WHERE person = ? AND created > ?").bind(me ?? "", Date.now() - 86400000).first<{ n: number }>())!.n >= 50) return void res.status(429).json({ error: "That's a lot of reports. Try again tomorrow." });
  const { meta } = await db.prepare(`
    INSERT INTO reports (person, kind, target, reason, details) SELECT o.id, ?3, CAST(x.id AS TEXT), ?4, ?5
    FROM ${table} x JOIN people o ON o.id = ?2 WHERE ${where} AND NOT ${yours ?? `(${who} IS ?2)`}
    ON CONFLICT DO UPDATE SET reason = excluded.reason, details = excluded.details`).bind(target, me ?? "", kind, reason, details).run();
  if (!meta.changes) return void res.status(403).json({ error: "You can't report that. Sign in, or it might be gone already." });
  if (saved.includes(reason)) await keepCopy(db, kind, target, reason);
  res.json({});
}
