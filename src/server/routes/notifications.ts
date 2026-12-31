// Notifications aren't saved anywhere, they're worked out from follows, forks, suggestions, invites and comments.
// Only moderator removals are saved, in removals, since the thing itself is gone
// ponytail: runs the whole query each time, save them in a table once it gets slow
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request } from "express";
import { roomOf } from "../live.ts";
import { isHere } from "../things.ts";

// D1 allows 5 parts in a UNION at most, so some are inside others. ?1 is you. A comment that's more than one kind is only in here once. Leaves out yourself, people you blocked, kinds you turned off, and muted posts and threads
export const notes = `
  SELECT kind, at, who, program, post, comment, max(kind = 'mention') AS named FROM (
    SELECT kind, at, who, program, post, comment FROM (
      SELECT 'follow' AS kind, f.created AS at, f.person AS who, NULL AS program, NULL AS post, NULL AS comment FROM follows f WHERE f.follows = ?1
      UNION ALL
      SELECT 'mention', m.created, coalesce(c.author, w.author), c.program, coalesce(c.post, m.post), m.comment FROM mentions m LEFT JOIN comments c ON c.id = m.comment LEFT JOIN posts w ON w.id = m.post
        WHERE m.person = ?1 AND m.gone = 0 AND coalesce(c.deleted, 0) = 0 AND NOT EXISTS (SELECT 1 FROM muted_threads WHERE person = ?1 AND comment = coalesce(c.parent, c.id))
      UNION ALL
      SELECT 'answer', t.answered, t.author, t.program, NULL, a.id FROM comments a JOIN comments t ON t.answer = a.id WHERE a.author = ?1 AND a.deleted = 0 AND t.deleted = 0)
    UNION ALL
    SELECT kind, at, who, program, NULL, suggestion FROM (
      SELECT 'fork' AS kind, p.created AS at, p.owner AS who, p.id AS program, NULL AS suggestion FROM programs p JOIN developers d ON d.program = p.forked_from AND d.person = ?1 AND p.private = 0
      UNION ALL
      SELECT 'suggest', s.created, s.person, s.program, s.id FROM suggestions s JOIN developers d ON d.program = s.program AND d.person = ?1)
    UNION ALL
    SELECT iif(EXISTS (SELECT 1 FROM developers WHERE program = p.id AND person = ?1), 'owner', 'invite'), i.created, p.owner, p.id, NULL, NULL FROM invites i JOIN programs p ON p.id = i.program WHERE i.person = ?1
    UNION ALL
    SELECT kind, at, who, NULL, NULL, team FROM (
      SELECT iif(EXISTS (SELECT 1 FROM team_members WHERE team = i.team AND person = ?1), 'team-lead', 'team') AS kind, i.created AS at, (SELECT person FROM team_members WHERE team = i.team AND role = 'leader') AS who, i.team FROM team_invites i WHERE i.person = ?1
      UNION ALL
      SELECT 'team-ask', r.created, r.person, r.team FROM team_requests r JOIN team_members m ON m.team = r.team AND m.person = ?1 AND m.role <> 'member'
      UNION ALL
      SELECT 'team-in', joined, let_in, team FROM team_members WHERE person = ?1 AND let_in IS NOT NULL
      UNION ALL
      SELECT 'switch', created, account, NULL FROM switchers WHERE person = ?1 AND accepted = 0)
    UNION ALL
    SELECT iif(t.id IS NULL, 'comment', 'reply'), c.created, c.author, c.program, c.post, c.id FROM comments c LEFT JOIN comments t ON t.id = c.parent
      WHERE (c.program IN (SELECT program FROM developers WHERE person = ?1) OR c.post IN (SELECT id FROM posts WHERE author = ?1)
          OR c.parent IN (SELECT coalesce(parent, id) FROM comments WHERE author = ?1))
        AND c.deleted = 0 AND iif(t.id IS NULL,
        c.program IN (SELECT program FROM developers WHERE person = ?1) OR c.post IN (SELECT id FROM posts WHERE author = ?1),
        (t.author = ?1 OR EXISTS (SELECT 1 FROM comments o WHERE o.parent = t.id AND o.author = ?1 AND o.id < c.id))
          AND NOT EXISTS (SELECT 1 FROM muted_threads WHERE person = ?1 AND comment = t.id))
  ) WHERE who <> ?1
    AND kind NOT IN (SELECT value FROM json_each((SELECT notes_off FROM people WHERE id = ?1)))
    AND (comment IS NULL OR program IS NULL OR kind = 'suggest' OR EXISTS (SELECT 1 FROM programs x WHERE x.id = program AND x.private = 0))
    AND who NOT IN (SELECT blocked FROM blocks WHERE person = ?1)
    AND coalesce(post, 0) NOT IN (SELECT post FROM muted_posts WHERE person = ?1)
  GROUP BY CASE WHEN kind NOT IN ('comment', 'reply', 'mention') THEN kind || ' ' || at || ' ' || who || ' ' || coalesce(program, comment, '') WHEN comment IS NULL THEN 'post ' || post ELSE comment END`;

export const unread = async (db: D1Database, me: string) => (await db.prepare(`SELECT
    (SELECT count(*) FROM (${notes}) WHERE at > s.seen) + (SELECT count(*) FROM removals WHERE person = ?1 AND created > s.seen) AS n
  FROM people s WHERE s.id = ?1`).bind(me).first<{ n: number }>())?.n ?? 0;

export function notifications(db: D1Database, userId: (req: Request) => Promise<string | undefined>) {
  const router = Router();

  router.get("/notifications", async (req, res) => {
    const me = await userId(req);
    if (!me) return void res.status(401).json({ error: "Sign in to see notifications." });
    const [{ results }, { results: removed }] = await Promise.all([db.prepare(`
      SELECT n.kind, n.at, n.program, n.post, c.lesson, n.comment, o.name, o.nick, p.name AS programName, t.name AS team,
        coalesce(c.text, substr(s.note, 1, 140), w.text) AS text, n.at > (SELECT seen FROM people WHERE id = ?1) AS new
      FROM (${notes}) n JOIN people o ON o.id = n.who
        LEFT JOIN programs p ON p.id = n.program LEFT JOIN comments c ON c.id = n.comment AND n.kind IN ('comment', 'reply', 'mention', 'answer') LEFT JOIN posts w ON w.id = n.post AND n.comment IS NULL LEFT JOIN suggestions s ON s.id = n.comment AND n.kind = 'suggest' LEFT JOIN teams t ON t.id = n.comment AND n.kind LIKE 'team%'
      ORDER BY n.at DESC LIMIT 50`).bind(me).all<{ at: number }>(),
      db.prepare(`SELECT 'removed' AS kind, created AS at, kind AS removedKind, what AS text, reason, created > (SELECT seen FROM people WHERE id = ?1) AS new
        FROM removals WHERE person = ?1 ORDER BY created DESC LIMIT 50`).bind(me).all<{ at: number }>(),
      isHere(db, me)]);
    res.json([...results, ...removed].sort((a, b) => b.at - a.at).slice(0, 50));
  });

  // which room to wait in for new ones, see join in index.ts
  router.get("/notifications/live", async (req, res) => {
    const me = await userId(req);
    if (!me) return void res.status(401).json({ error: "Sign in to see notifications." });
    res.json({ room: roomOf(me) });
  });

  router.post("/notifications/seen", async (req, res) => {
    await db.prepare("UPDATE people SET seen = ? WHERE id = ?").bind(Date.now(), await userId(req) ?? "").run();
    res.json({});
  });

  return router;
}
