// What the server does on a timer. The times are in wrangler.jsonc
import type { D1Database } from "@cloudflare/workers-types";
import { urgent } from "../reasons.ts";
import type { Email } from "./email.ts";
import { poke } from "./live.ts";
import { wait } from "./routes/usernames.ts";

const day = 86400000;

/** Emails moderators about new urgent reports, at most once an hour so nobody can use it to fill their inboxes */
export async function alertModerators(db: D1Database, site: string, send: (to: string, email: Email) => Promise<void>, now = Date.now()) {
  const { results } = await db.prepare(`SELECT id FROM reports WHERE closed IS NULL AND alerted IS NULL AND reason IN (${urgent.map(() => "?")})
    AND NOT EXISTS (SELECT 1 FROM reports WHERE alerted > ?)`).bind(...urgent, now - 3600000).all<{ id: number }>();
  if (!results.length) return;
  const { results: moderators } = await db.prepare(`SELECT u.email FROM moderators m JOIN "user" u ON u.id = m.person`).all<{ email: string }>();
  const n = results.length;
  const sent = await Promise.allSettled(moderators.map(m => send(m.email, {
    subject: n === 1 ? "Urgent Report" : `${n} urgent reports`, before: `Someone reported ${n === 1 ? "something" : "things"} on RunThisThing that can't wait.`,
    button: "Open Reports", url: `${site}/reports`, after: "You're getting this because you're a moderator.",
  })));
  // if every one failed, the next run tries again
  if (sent.some(s => s.status === "fulfilled")) await db.prepare("UPDATE reports SET alerted = ? WHERE id IN (SELECT value FROM json_each(?))").bind(now, JSON.stringify(results.map(r => r.id))).run();
}

/** Hands over usernames moderators said yes to, once the owner has had 30 days to come back */
export async function giveUsernames(db: D1Database, now = Date.now()) {
  const tell = (person: string, kind: string, name: string) => db.prepare("INSERT INTO removals (person, kind, what, created) VALUES (?, ?, ?, ?)").bind(person, kind, name, now);
  const { results } = await db.prepare(`SELECT r.id, r.person, r.owner, r.name, (o.name <> r.name OR coalesce(u.active, 0) >= r.approved
      OR EXISTS (SELECT 1 FROM suspensions WHERE person = r.person AND (until IS NULL OR until > ?1))) AS no, r.approved <= ?1 - ?2 AS ready
    FROM username_requests r JOIN people o ON o.id = r.owner LEFT JOIN "user" u ON u.id = r.owner WHERE r.closed IS NULL AND r.approved IS NOT NULL ORDER BY r.approved, r.id`)
    .bind(now, wait).all<{ id: number; person: string; owner: string; name: string; no: number; ready: number }>();
  const given = new Set<string>();
  for (const { id, person, owner, name, ...r } of results) {
    const no = r.no || given.has(owner);
    if (!no && !r.ready) continue;
    if (!no) given.add(owner);
    await db.batch([
      db.prepare("UPDATE username_requests SET closed = ?, outcome = ? WHERE id = ?").bind(now, no ? "declined" : "given", id),
      tell(person, no ? "no-name" : "got-name", name),
      ...no ? [] : [
        tell(owner, "lost-name", name),
        db.prepare("UPDATE people SET name = 'user-' || lower(hex(randomblob(4))) WHERE id = ?").bind(owner),
        db.prepare("UPDATE people SET name = ? WHERE id = ?").bind(name, person),
        db.prepare("DELETE FROM verification WHERE identifier IN ('username:' || ?, 'username:' || ?)").bind(owner, person),
      ],
    ]);
    poke(person, owner);
  }
}

/** Deletes what the Privacy Policy says we don't keep. The law wants evidence kept for a year after it's sent to NCMEC */
export const cleanUp = (db: D1Database, now = Date.now()) => db.batch([
  db.prepare("DELETE FROM session WHERE expiresAt < ?").bind(new Date(now).toISOString()),
  db.prepare("DELETE FROM verification WHERE expiresAt < ?").bind(new Date(now).toISOString()),
  db.prepare(`DELETE FROM "rateLimit" WHERE lastRequest < ?`).bind(now - day),
  db.prepare("DELETE FROM sign_ups WHERE created < ?").bind(now - day),
  db.prepare("DELETE FROM blocked_networks WHERE until < ?").bind(now),
  db.prepare("DELETE FROM evidence WHERE created < ?").bind(now - 396 * day),
  db.prepare("DELETE FROM suspensions WHERE until < ?").bind(now),
  db.prepare("DELETE FROM votes WHERE kind IN ('suspend', 'lift') AND target NOT IN (SELECT person FROM suspensions)"),
]);
