// Everything people can report, and what reporting and moderating need to know about each
import { namesIn } from "../client/comments/format.ts";
import type { D1Database } from "@cloudflare/workers-types";
import type { Response } from "express";
import { hides, saved } from "../reasons.ts";
import { readCode, readPicture } from "./blobs.ts";
import { pokeAll } from "./live.ts";
import { hide } from "./pictures.ts";

/** SQL for who can use what moderators get, which takes two-step sign-in */
export const moderators = `(SELECT person FROM moderators JOIN "user" ON "user".id = person WHERE twoFactorEnabled = 1)`;
/** SQL for someone's nickname effect, while their upgrade lasts. The moderator one goes away once they aren't one */
export const effectOf = (o: string) => `iif(${o}.paid > unixepoch() * 1000 AND (${o}.effect NOT LIKE '% mod' OR ${o}.id IN ${moderators}), ${o}.effect, '')`;

const number = "x.id = CAST(?1 AS INTEGER)", text = "substr(x.text, 1, 140)";

const pictures = { picture: "(SELECT coalesce(next_picture, picture) FROM programs WHERE id = x.picture)", banner: "(SELECT coalesce(next_picture, picture) FROM programs WHERE id = x.banner)" };

// who made it, what to call it when telling them it's gone, and what goes in a locked copy. blobs get added to the copy. ?1 is its id
export const things: Record<string, { table: string; where: string; who: string; what: string; copy: string; blobs?: Record<string, string>; yours?: string }> = {
  comment: { table: "comments", where: `${number} AND x.deleted = 0`, who: "x.author", what: text, copy: "x.text" },
  post: { table: "posts", where: number, who: "x.author", what: text, copy: "x.text" },
  program: {
    table: "programs", where: "x.id = ?1", who: "x.owner", what: "x.name",
    copy: "json_object('name', x.name)", blobs: { files: "x.code", jpeg: "x.picture" },
    yours: "(x.owner IS ?2 OR x.private = 0 AND EXISTS (SELECT 1 FROM developers WHERE program = x.id AND person = ?2))",
  },
  person: { table: "people", where: "x.id = ?1", who: "x.id", what: "NULL", copy: "json_object('name', x.name, 'nick', x.nick, 'bio', x.bio)",
    blobs: pictures },
  team: { table: "teams", where: number, who: "(SELECT person FROM team_members WHERE team = x.id AND role = 'leader')", what: "x.name", copy: "json_object('name', x.name, 'bio', x.bio)", blobs: pictures },
  suggestion: { table: "suggestions", where: number, who: "x.person", what: "substr(x.note, 1, 140)", copy: "json_object('note', x.note)", blobs: { files: "x.code" } },
};

/** SQL for when someone can start commenting and posting, or NULL if they already can. now is SQL too */
export const talksAt = (now: string) => `iif(people.approved = 1 OR people.joined + 259200000 <= ${now}, NULL, people.joined + 259200000)`; // 3 days
/** SQL for whether someone's votes count yet. New people can vote, but nobody else sees it */
export const counts = (who: string) => `EXISTS (SELECT 1 FROM people WHERE people.id = ${who} AND ${talksAt("unixepoch() * 1000")} IS NULL)`;
/** SQL for whether two accounts are linked */
export const linked = (a: string, b: string) => `EXISTS (SELECT 1 FROM switchers WHERE accepted = 1 AND (account = ${a} AND person = ${b} OR account = ${b} AND person = ${a}))`;
/** SQL for whether either one blocked the other */
export const blocked = (a: string, b: string) => `EXISTS (SELECT 1 FROM blocks WHERE person IN (${a}, ${b}) AND blocked IN (${a}, ${b}))`;
/** SQL for the names of the accounts linked to one, as JSON */
export const linksOf = (id: string) => `(SELECT json_group_array(name) FROM people WHERE id IN (SELECT account FROM switchers WHERE accepted = 1 AND person = ${id} UNION SELECT person FROM switchers WHERE accepted = 1 AND account = ${id}))`;
export const yourOther = "You can't vote on your other account's stuff.";
export const tooNew = "New accounts can't comment or post yet.";

/** Tells the first 10 people a comment or post names. After an edit, only the new ones */
export async function mention(db: D1Database, on: "comment" | "post", id: unknown, text: string) {
  const names = JSON.stringify(namesIn(text).slice(0, 10)), who = "(SELECT id FROM people WHERE name IN (SELECT value FROM json_each(?2)))", now = Date.now();
  await db.batch([
    db.prepare(`UPDATE mentions SET gone = person NOT IN ${who} WHERE ${on} = ?1`).bind(id, names),
    db.prepare(`INSERT INTO mentions (person, ${on}, created) SELECT id, ?1, ?3 FROM people WHERE id IN ${who} ON CONFLICT DO NOTHING`).bind(id, names, now),
  ]);
  if (names !== "[]") await pokeAll(db, `SELECT person FROM mentions WHERE ${on} = ? AND created = ?`, id, now);
}

/** Saves a locked copy, if it's still there and has an open report. Skips ones that are already saved */
export async function keepCopy(db: D1Database, kind: string, target: string, reason: string | null = null) {
  const { table, where, who, what, copy, blobs } = things[kind]!, from = `FROM ${table} x WHERE ${where}`;
  // if it's too big to save whole, at least save who and what
  for (const part of [copy, what]) try {
    const found = await db.prepare(`SELECT ${part} AS content ${from}`).bind(target).first<{ content: string | null }>();
    if (!found) return;
    let { content } = found, code: number | null = null;
    if (blobs && part === copy) {
      const all = Object.entries(blobs).map(async ([key, id]) => [key, key === "files" ? JSON.parse((await readCode(db, `SELECT ${id} ${from}`, target))?.text ?? "null")
        : (await readPicture(db, `SELECT ${id} ${from}`, target))?.toString("base64") ?? null]);
      const copied = { ...JSON.parse(content!), ...Object.fromEntries(await Promise.all(all)) };
      content = JSON.stringify(copied);
      if (blobs.files && Buffer.byteLength(content) > 1_500_000) { // too big to copy, so it holds on to the code itself
        code = (await db.prepare(`SELECT ${blobs.files} AS id ${from}`).bind(target).first<{ id: number }>())?.id ?? null;
        content = JSON.stringify({ ...copied, files: `blob ${code}` });
      }
    }
    return await db.prepare(`
      INSERT INTO evidence (kind, target, person, name, email, sign_ins, content, reason, created, code)
      SELECT ?2, ?1, w.who, (SELECT name FROM people WHERE id = w.who), (SELECT email FROM "user" WHERE id = w.who),
        (SELECT json_group_array(json_object('ip', ipAddress, 'browser', userAgent, 'at', createdAt)) FROM session WHERE userId = w.who OR acting = w.who), ?4,
        coalesce(?3, (SELECT reason FROM reports WHERE kind = ?2 AND target = ?1 AND closed IS NULL GROUP BY reason ORDER BY count(*) DESC LIMIT 1)),
        CAST(unixepoch('subsec') * 1000 AS INTEGER), ?5
      FROM (SELECT ${who} AS who ${from}) w
      WHERE EXISTS (SELECT 1 FROM reports WHERE kind = ?2 AND target = ?1 AND closed IS NULL)
        AND NOT EXISTS (SELECT 1 FROM evidence WHERE kind = ?2 AND target = ?1 AND content IS ?4)`).bind(target, kind, reason, content, code).run();
  } catch (error) { console.error(error); }
}

/** Hides a reported program until a moderator looks: right away if it's sexual, or once 3 people report it. Suspended people don't count.
 * One person can only hide 5 a day on their own, and once a moderator keeps it, it stays up until its code changes */
const hold = (db: D1Database, id: string, me: string, reason: string) => db.prepare(`
  UPDATE programs SET ${hide}, held = 1 WHERE id = ?1 AND private = 0
    AND NOT EXISTS (SELECT 1 FROM reports WHERE kind = 'program' AND target = ?1 AND outcome = 'kept' AND closed >= programs.updated)
    AND (?3 = ?4 AND ?2 NOT IN (SELECT person FROM suspensions WHERE until IS NULL OR until > ?5)
        AND (SELECT count(*) FROM reports WHERE kind = 'program' AND person = ?2 AND reason = ?4 AND created > ?5 - 86400000) <= 5
      OR (SELECT count(*) FROM reports WHERE kind = 'program' AND target = ?1 AND closed IS NULL AND person NOT IN (SELECT person FROM suspensions WHERE until IS NULL OR until > ?5)) >= 3)`)
  .bind(id, me, reason, hides, Date.now()).run();

export async function report(db: D1Database, res: Response, kind: string, target: string, me: string | undefined, body: any) {
  const { reason, details = "" } = body ?? {}, { table, where, who, yours } = things[kind]!;
  if (typeof reason !== "string" || !reason || reason.length > 100 || typeof details !== "string" || details.length > 500) return void res.status(400).json({ error: "Pick what's wrong with it." });
  // each can save a copy, so one person can't fill the database
  if ((await db.prepare("SELECT count(*) AS n FROM reports WHERE person = ? AND created > ?").bind(me ?? "", Date.now() - 86400000).first<{ n: number }>())!.n >= 50) return void res.status(429).json({ error: "That's a lot of reports. Try again tomorrow." });
  const { meta } = await db.prepare(`
    INSERT INTO reports (person, kind, target, reason, details) SELECT o.id, ?3, CAST(x.id AS TEXT), ?4, ?5
    FROM ${table} x JOIN people o ON o.id = ?2 WHERE ${where} AND NOT ${yours ?? `(${who} IS ?2)`}
    ON CONFLICT DO UPDATE SET reason = excluded.reason, details = excluded.details, created = iif(reason = excluded.reason, created, excluded.created)`).bind(target, me ?? "", kind, reason, details).run();
  if (!meta.changes) return void res.status(403).json({ error: "You can't report that. Sign in, or it might be gone already." });
  if (saved.includes(reason)) await keepCopy(db, kind, target, reason);
  if (kind === "program") await hold(db, target, me!, reason);
  res.json({});
}

/** Why they can't do things only the site's developers can. "none" when they aren't one, and "" when they can */
export async function devProblem(db: D1Database, person = "") {
  const dev = await db.prepare(`SELECT (SELECT twoFactorEnabled FROM "user" WHERE id = person) AS safe FROM devs WHERE person = ?`).bind(person).first();
  return !dev ? "none" : dev.safe ? "" : "Turn on two-step sign-in first.";
}

/** Says they have the site open, once a minute at most. Does nothing if they turned it off */
export const isHere = (db: D1Database, id: string, now = Date.now()) => db.prepare("UPDATE people SET online = ?2 WHERE id = ?1 AND online < ?2 - 50000").bind(id, now).run();
/** If me can see that o has the site open. Only for people o said yes to: friends, private teams, and the programs they make together. Anyone can join an open team, so those don't count */
export const onlineTo = (o: string, me: string) => `(coalesce(${o}.online, 0) > unixepoch() * 1000 - 180000 AND ${o}.id <> ${me}
  AND NOT ${blocked(o + ".id", me)}
  AND (EXISTS (SELECT 1 FROM follows a JOIN follows b ON b.person = a.follows AND b.follows = a.person WHERE a.person = ${me} AND a.follows = ${o}.id)
    OR EXISTS (SELECT 1 FROM team_members a JOIN team_members b ON b.team = a.team JOIN teams t ON t.id = a.team AND t.open = 0 WHERE a.person = ${me} AND b.person = ${o}.id)
    OR EXISTS (SELECT 1 FROM developers a JOIN developers b ON b.program = a.program WHERE a.person = ${me} AND b.person = ${o}.id)))`;
