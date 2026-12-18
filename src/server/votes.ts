// Things one moderator can't do alone. Each vote also goes in the discussion, so there's a record of who did what
import type { D1Database } from "@cloudflare/workers-types";

export const needed = 2;

// what each vote is for, and which discussion it shows up in. site means a site programs could load from
const kinds = {
  account: ["person", "delete the account"], suspend: ["person", "suspend them until lifted"],
  lift: ["person", "lift the suspension"], site: ["site", "let programs load from here"],
} as const;

/** Adds your vote or takes it back. Gives back true once there are enough. Only counts people who are still moderators */
export async function vote(db: D1Database, kind: keyof typeof kinds, target: string, me: string, yes = true) {
  const [about, what] = kinds[kind];
  await db.batch([
    yes ? db.prepare("INSERT INTO votes (kind, target, person, yes) VALUES (?, ?, ?, 1) ON CONFLICT DO NOTHING").bind(kind, target, me)
      : db.prepare("DELETE FROM votes WHERE kind = ? AND target = ? AND person = ?").bind(kind, target, me),
    db.prepare("INSERT INTO notes (kind, target, person, text, created) SELECT ?, ?, ?, ?, ? WHERE changes() > 0").bind(about, target, me, `${yes ? "Voted" : "Took back a vote"} to ${what}`, Date.now()),
  ]);
  return (await db.prepare("SELECT count(*) AS n FROM votes JOIN moderators USING (person) WHERE kind = ? AND target = ?").bind(kind, target).first<{ n: number }>())!.n >= needed;
}

/** For a SELECT: the names of everyone who voted, as JSON */
export const voters = (kind: string, target: string) => `(SELECT json_group_array(p.name) FROM votes v JOIN moderators USING (person) JOIN people p ON p.id = v.person WHERE v.kind = ${kind} AND v.target = ${target})`;
