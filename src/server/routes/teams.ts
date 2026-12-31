// Teams: the leader picks captains and edits or deletes the team, captains invite, let in and remove members
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request, type Response } from "express";
import { poke, pokeAll } from "../live.ts";
import { onlineTo, report } from "../things.ts";
import { badName, clean, isBad } from "../words.ts";
import { card, img, newImg } from "./programs.ts";

const rank = { leader: 3, captain: 2, member: 1 } as Record<string, number>;
const reserved = /^(admin|administrator|mod|moderator|moderators|staff|support|system|official|rtt|runthisthing|lowarc)$/i;

/** The teams someone is on, ?1 */
export const yourTeams = `SELECT t.name, t.bio, (SELECT ${img} FROM programs p WHERE p.id = t.picture) AS img, m.role, m.pinned, m.joined,
  (SELECT count(*) FROM team_members WHERE team = t.id) AS members, (SELECT count(*) FROM team_programs o JOIN programs p ON p.id = o.program AND p.private = 0 WHERE o.team = t.id) AS programs
  FROM teams t JOIN team_members m ON m.team = t.id AND m.person = ?1 ORDER BY m.joined DESC`;

export function teams(db: D1Database, userId: (req: Request) => Promise<string | undefined>) {
  const router = Router();
  // the team, and your rank on it: 0 if you're not on it
  const where = async (req: Request) => {
    const me = await userId(req) ?? "";
    const team = await db.prepare("SELECT t.id, t.name, coalesce((SELECT role FROM team_members WHERE team = t.id AND person = ?2), '') AS role FROM teams t WHERE t.name = ?1")
      .bind(req.params.name, me).first<{ id: number; name: string; role: string }>();
    return team && { ...team, me, rank: rank[team.role] ?? 0 };
  };

  const leads = async (person: string) => (await db.prepare("SELECT count(*) AS n FROM team_members WHERE person = ? AND role = 'leader'").bind(person).first<{ n: number }>())!.n;
  const tooMany = { error: "You can lead up to 10 teams." };

  // only captains and up see who's waiting
  const waiting = (table: string, { id, rank }: { id: number; rank: number }) => db.prepare(`SELECT o.name, o.nick, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img
    FROM ${table} i JOIN people o ON o.id = i.person WHERE i.team = ?1 AND ?2 >= 2 AND i.person NOT IN (SELECT person FROM team_members WHERE team = ?1) ORDER BY i.created DESC`).bind(id, rank).all();

  router.get("/teams", async (req, res) => {
    const me = await userId(req) ?? "";
    const [mine, invites] = await Promise.all([
      db.prepare(yourTeams).bind(me).all(),
      db.prepare(`SELECT t.name, t.bio, (SELECT ${img} FROM programs p WHERE p.id = t.picture) AS img, i.created FROM team_invites i JOIN teams t ON t.id = i.team WHERE i.person = ?1 AND NOT EXISTS (SELECT 1 FROM team_members WHERE team = t.id AND person = ?1) ORDER BY i.created DESC`).bind(me).all(),
    ]);
    res.json({ teams: mine.results, invites: invites.results });
  });

  router.post("/teams", async (req, res) => {
    const me = await userId(req);
    if (!me) return void res.status(401).json({ error: "Sign in to make a team." });
    const { name, bio = "", open = false } = req.body ?? {};
    if (typeof name !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/.test(name)) return void res.status(400).json({ error: "Names are 2 to 30 letters, numbers, - and _." });
    if (typeof bio !== "string" || bio.length > 200) return void res.status(400).json({ error: "That bio is too long." });
    if (isBad(name)) return void res.status(400).json({ error: badName });
    if (reserved.test(name) || await db.prepare("SELECT 1 FROM people WHERE name = ?").bind(name).first()) return void res.status(409).json({ error: "That name is taken." });
    if (!await db.prepare("SELECT 1 FROM people WHERE id = ?").bind(me).first()) return void res.status(403).json({ error: "Pick a username first." });
    if (await leads(me) >= 10) return void res.status(403).json(tooMany);
    try {
      await db.batch([
        db.prepare("INSERT INTO teams (name, bio, open) VALUES (?, ?, ?)").bind(name, clean(bio.trim()), +(open === true)),
        db.prepare("INSERT INTO team_members (team, person, role) VALUES ((SELECT id FROM teams WHERE name = ?), ?, 'leader')").bind(name, me),
      ]);
    } catch (error) {
      if (!String(error).includes("UNIQUE")) throw error;
      return void res.status(409).json({ error: "That name is taken." });
    }
    res.status(201).json({ name });
  });

  router.get("/teams/:name", async (req, res) => {
    const team = await where(req);
    if (!team) return void res.status(404).json({ error: "There's no team with that name." });
    const [info, members, programs, invited, invites, reported, asked, requests] = await Promise.all([
      db.prepare(`SELECT t.name, t.bio, t.created, t.open, (SELECT ${newImg} FROM programs p WHERE p.id = t.picture) AS img, (SELECT ${newImg} FROM programs p WHERE p.id = t.banner) AS banner,
        (SELECT count(*) FROM team_follows WHERE team = t.id) AS followers, EXISTS (SELECT 1 FROM team_follows WHERE team = t.id AND person = ?2) AS following FROM teams t WHERE t.id = ?1`).bind(team.id, team.me).all(),
      db.prepare(`SELECT o.name, o.nick, m.role, ${onlineTo("o", "?2")} AS online, ?3 = 3 AND EXISTS (SELECT 1 FROM team_invites WHERE team = m.team AND person = o.id) AS offered, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img FROM team_members m JOIN people o ON o.id = m.person
        WHERE m.team = ?1 ORDER BY CASE m.role WHEN 'leader' THEN 0 WHEN 'captain' THEN 1 ELSE 2 END, m.joined`).bind(team.id, team.me, team.rank).all(),
      db.prepare(`SELECT ${card} FROM team_programs t JOIN programs p ON p.id = t.program WHERE t.team = ? AND p.private = 0 ORDER BY t.added DESC`).bind(team.id).all(),
      db.prepare("SELECT 1 FROM team_invites WHERE team = ? AND person = ?").bind(team.id, team.me).all(),
      waiting("team_invites", team),
      db.prepare("SELECT 1 FROM reports WHERE kind = 'team' AND target = CAST(? AS TEXT) AND person = ? AND closed IS NULL").bind(String(team.id), team.me).all(),
      db.prepare("SELECT 1 FROM team_requests WHERE team = ? AND person = ?").bind(team.id, team.me).all(),
      waiting("team_requests", team),
    ]);
    res.json({ ...info.results[0] as object, role: team.role, invited: !!invited.results.length, reported: !!reported.results.length, members: members.results, programs: programs.results, invites: invites.results, asked: !!asked.results.length, requests: requests.results });
  });

  router.patch("/teams/:name", async (req, res) => {
    const team = await where(req), { bio, picture, banner, open } = req.body ?? {};
    if (typeof bio !== "string" || bio.length > 200) return void res.status(400).json({ error: "That bio is too long." });
    if (team?.rank !== 3) return void res.status(403).json({ error: "Only the leader can change that." });
    await db.prepare("UPDATE teams SET bio = ? WHERE id = ?").bind(clean(bio.trim()), team.id).run();
    if (typeof open === "boolean") await db.prepare("UPDATE teams SET open = ? WHERE id = ?").bind(+open, team.id).run();
    // from the team's programs, or the one it has now
    for (const [column, program] of [["picture", picture], ["banner", banner]]) {
      if (typeof program !== "string") continue;
      await db.prepare(`UPDATE teams SET ${column} = (SELECT p.id FROM programs p WHERE p.id = ?2 AND p.private = 0 AND p.thumb IS NOT NULL
        AND (p.id = teams.${column} OR EXISTS (SELECT 1 FROM team_programs WHERE team = ?1 AND program = p.id))) WHERE id = ?1`).bind(team.id, program).run();
    }
    res.json({});
  });

  router.delete("/teams/:name", async (req, res) => {
    const team = await where(req);
    if (team?.rank !== 3) return void res.status(403).json({ error: "Only the leader can delete the team." });
    await db.prepare("DELETE FROM teams WHERE id = ?").bind(team.id).run();
    res.json({});
  });

  router.post("/teams/:name/report", async (req, res) => {
    const team = await where(req);
    await report(db, res, "team", String(team?.id ?? ""), team?.me, req.body);
  });

  // Some at a time, all or none of them. Not anyone who blocked you, or who you blocked. Anyone who already asked is in right away
  router.post("/teams/:name/invites", async (req, res) => {
    const team = await where(req), names = req.body?.names;
    if (!team || team.rank < 2) return void res.status(403).json({ error: "Only the leader and captains can invite people." });
    if (!Array.isArray(names) || !names.length || names.length > 50 || names.some(n => typeof n !== "string")) return void res.status(400).json({ error: "Invite 1 to 50 people at a time." });
    const { results: who } = await db.prepare(`SELECT id, name, EXISTS (SELECT 1 FROM blocks WHERE person IN (?2, people.id) AND blocked IN (?2, people.id)) AS blocked
      FROM people WHERE name IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(names), team.me).all<{ id: string; name: string; blocked: number }>();
    if (who.length < new Set(names.map(n => n.toLowerCase())).size) return void res.status(404).json({ error: "Nobody has that username." });
    const blocked = who.find(p => p.blocked);
    if (blocked) return void res.status(403).json({ error: `You can't invite ${blocked.name}.` });
    const ids = JSON.stringify(who.map(p => p.id));
    await db.batch([
      db.prepare("INSERT INTO team_members (team, person, let_in) SELECT team, person, ?3 FROM team_requests WHERE team = ?1 AND person IN (SELECT value FROM json_each(?2))").bind(team.id, ids, team.me),
      db.prepare("INSERT INTO team_invites (team, person) SELECT ?1, value FROM json_each(?2) WHERE value NOT IN (SELECT person FROM team_members WHERE team = ?1) ON CONFLICT DO NOTHING").bind(team.id, ids),
    ]);
    poke(...who.map(p => p.id));
    res.status(201).json({});
  });

  // captains cancel invites, and the person invited says no
  router.delete("/teams/:name/invites/:person", async (req, res) => {
    const team = await where(req);
    if (!team) return void res.status(404).json({ error: "There's no team with that name." });
    const { meta } = await db.prepare("DELETE FROM team_invites WHERE team = ? AND person = (SELECT id FROM people WHERE name = ?) AND (person = ? OR ? >= 2)")
      .bind(team.id, req.params.person, team.me, team.rank).run();
    if (!meta.changes) return void res.status(403).json({ error: "That invite is gone, or it isn't yours." });
    res.json({});
  });

  // an invite for someone who's already on the team is to lead it, one at a time. Joining says yes, and the old leader's a captain after
  const offers = "DELETE FROM team_invites WHERE team = ?1 AND person IN (SELECT person FROM team_members WHERE team = ?1)";
  router.put("/teams/:name/leader", async (req, res) => {
    const team = await where(req);
    if (team?.rank !== 3) return void res.status(403).json({ error: "Only the leader can do that." });
    const who = await db.prepare(`SELECT o.id FROM team_members m JOIN people o ON o.id = m.person WHERE m.team = ?1 AND o.name = ?2 AND o.id <> ?3
      AND NOT EXISTS (SELECT 1 FROM blocks WHERE person IN (?3, o.id) AND blocked IN (?3, o.id))`).bind(team.id, String(req.body?.name ?? ""), team.me).first<{ id: string }>();
    if (!who) return void res.status(403).json({ error: "You can't make them the leader." });
    await db.batch([db.prepare(offers).bind(team.id), db.prepare("INSERT INTO team_invites (team, person) VALUES (?, ?)").bind(team.id, who.id)]);
    poke(who.id);
    res.json({});
  });

  // you're in if they invited you or it's open. Otherwise it asks. Not if you and the leader blocked each other
  router.post("/teams/:name/join", async (req, res) => {
    const team = await where(req);
    if (!team) return void res.status(404).json({ error: "There's no team with that name." });
    if (!team.me) return void res.status(401).json({ error: "Sign in to join teams." });
    if (team.rank) {
      const offered = `EXISTS (SELECT 1 FROM team_invites WHERE team = ?1 AND person = ?2)`;
      if (!await db.prepare(`SELECT 1 WHERE ${offered}`).bind(team.id, team.me).first()) return void res.status(409).json({ error: "You're already on the team." });
      if (await leads(team.me) >= 10) return void res.status(403).json(tooMany);
      await db.batch([
        db.prepare(`UPDATE team_members SET role = 'captain' WHERE team = ?1 AND role = 'leader' AND ${offered}`).bind(team.id, team.me),
        db.prepare(`UPDATE team_members SET role = 'leader' WHERE team = ?1 AND person = ?2 AND ${offered}`).bind(team.id, team.me),
        db.prepare(offers).bind(team.id),
      ]);
      return void res.json({ joined: true });
    }
    const can = `EXISTS (SELECT 1 FROM people WHERE id = ?2) AND NOT EXISTS (SELECT 1 FROM team_members WHERE team = ?1 AND person = ?2)
      AND NOT EXISTS (SELECT 1 FROM blocks b JOIN team_members l ON l.team = ?1 AND l.role = 'leader' WHERE b.person IN (?2, l.person) AND b.blocked IN (?2, l.person))`;
    await db.batch([
      db.prepare(`INSERT INTO team_members (team, person) SELECT id, ?2 FROM teams WHERE id = ?1 AND (EXISTS (SELECT 1 FROM team_invites WHERE team = ?1 AND person = ?2) OR open = 1 AND ${can}) ON CONFLICT DO NOTHING`).bind(team.id, team.me),
      db.prepare(`INSERT INTO team_requests (team, person) SELECT id, ?2 FROM teams WHERE id = ?1 AND open = 0 AND ${can} ON CONFLICT DO NOTHING`).bind(team.id, team.me),
    ]);
    const now = await db.prepare("SELECT EXISTS (SELECT 1 FROM team_members WHERE team = ?1 AND person = ?2) AS joined, EXISTS (SELECT 1 FROM team_requests WHERE team = ?1 AND person = ?2) AS asked").bind(team.id, team.me).first<{ joined: number; asked: number }>();
    if (!now!.joined && !now!.asked) return void res.status(403).json({ error: "You can't join this team." });
    if (now!.asked) await pokeAll(db, "SELECT person FROM team_members WHERE team = ? AND role <> 'member'", team.id);
    res.json({ joined: !!now!.joined });
  });

  router.post("/teams/:name/requests/:person", async (req, res) => {
    const team = await where(req);
    if (!team || team.rank < 2) return void res.status(403).json({ error: "Only the leader and captains can let people in." });
    const { meta } = await db.prepare("INSERT INTO team_members (team, person, let_in) SELECT team, person, ?3 FROM team_requests WHERE team = ?1 AND person = (SELECT id FROM people WHERE name = ?2)").bind(team.id, req.params.person, team.me).run();
    if (!meta.changes) return void res.status(404).json({ error: "They're not asking anymore." });
    await pokeAll(db, "SELECT id AS person FROM people WHERE name = ?", req.params.person);
    res.json({});
  });

  // captains say no, and whoever asked can take it back
  router.delete("/teams/:name/requests/:person", async (req, res) => {
    const team = await where(req);
    const { meta } = await db.prepare("DELETE FROM team_requests WHERE team = ? AND person = (SELECT id FROM people WHERE name = ?) AND (person = ? OR ? >= 2)")
      .bind(team?.id ?? 0, req.params.person, team?.me ?? "", team?.rank ?? 0).run();
    if (!meta.changes) return void res.status(403).json({ error: "They're not asking anymore." });
    res.json({});
  });

  const pin = (pinned: number) => async (req: Request, res: Response) => {
    const team = await where(req);
    const { meta } = await db.prepare("UPDATE team_members SET pinned = ? WHERE team = ? AND person = ?").bind(pinned, team?.id ?? 0, team?.me ?? "").run();
    if (!meta.changes) return void res.status(403).json({ error: "You can only pin teams you're on." });
    res.json({});
  };
  router.put("/teams/:name/pin", pin(1));
  router.delete("/teams/:name/pin", pin(0));

  // puts the team's posts in your News
  router.put("/teams/:name/follow", async (req, res) => {
    const team = await where(req);
    if (!team) return void res.status(404).json({ error: "There's no team with that name." });
    if (!team.me) return void res.status(401).json({ error: "Sign in to follow teams." });
    const { meta } = await db.prepare("INSERT INTO team_follows (team, person) SELECT ?1, id FROM people WHERE id = ?2 ON CONFLICT DO UPDATE SET person = excluded.person").bind(team.id, team.me).run();
    if (!meta.changes) return void res.status(403).json({ error: "Pick a username first." });
    res.json({});
  });
  router.delete("/teams/:name/follow", async (req, res) => {
    const team = await where(req);
    await db.prepare("DELETE FROM team_follows WHERE team = ? AND person = ?").bind(team?.id ?? 0, team?.me ?? "").run();
    res.json({});
  });

  router.put("/teams/:name/members/:person", async (req, res) => {
    const team = await where(req), { role } = req.body ?? {};
    if (role !== "captain" && role !== "member") return void res.status(400).json({ error: "That request doesn't look right." });
    if (team?.rank !== 3) return void res.status(403).json({ error: "Only the leader picks captains." });
    const { meta } = await db.prepare("UPDATE team_members SET role = ? WHERE team = ? AND person = (SELECT id FROM people WHERE name = ?) AND role <> 'leader'").bind(role, team.id, req.params.person).run();
    if (!meta.changes) return void res.status(404).json({ error: "They're not on the team." });
    res.json({});
  });

  // you can leave unless you lead it, and remove anyone ranked below you
  router.delete("/teams/:name/members/:person", async (req, res) => {
    const team = await where(req);
    if (!team) return void res.status(404).json({ error: "There's no team with that name." });
    const { meta } = await db.prepare(`DELETE FROM team_members WHERE team = ?1 AND person = (SELECT id FROM people WHERE name = ?2) AND role <> 'leader'
      AND (person = ?3 OR ?4 > CASE role WHEN 'captain' THEN 2 ELSE 1 END AND ?4 >= 2)`).bind(team.id, req.params.person, team.me, team.rank).run();
    if (!meta.changes) return void res.status(403).json({ error: team.rank === 3 && await db.prepare("SELECT 1 FROM people WHERE id = ? AND name = ?").bind(team.me, req.params.person).first()
      ? "Make someone else the leader first, or delete the team." : "You can't remove them." });
    res.json({});
  });

  router.post("/teams/:name/programs", async (req, res) => {
    const team = await where(req), ids = req.body?.ids;
    if (!team?.rank) return void res.status(403).json({ error: "Join the team first." });
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 || ids.some(id => typeof id !== "string")) return void res.status(400).json({ error: "Add 1 to 100 programs at a time." });
    const list = JSON.stringify([...new Set(ids)]), yours = "FROM programs WHERE id IN (SELECT value FROM json_each(?1)) AND owner = ?2 AND private = 0";
    if ((await db.prepare(`SELECT count(*) AS n ${yours}`).bind(list, team.me).first<{ n: number }>())!.n < new Set(ids).size) return void res.status(403).json({ error: "Only the program's owner can add it." });
    await db.prepare(`INSERT INTO team_programs (team, program) SELECT ?3, id ${yours} ON CONFLICT DO NOTHING`).bind(list, team.me, team.id).run();
    res.status(201).json({});
  });

  router.delete("/teams/:name/programs/:id", async (req, res) => {
    const team = await where(req);
    if (!team) return void res.status(404).json({ error: "There's no team with that name." });
    const { meta } = await db.prepare("DELETE FROM team_programs WHERE team = ? AND program = ? AND (? = 3 OR program IN (SELECT id FROM programs WHERE owner = ?))")
      .bind(team.id, req.params.id, team.rank, team.me).run();
    if (!meta.changes) return void res.status(403).json({ error: "Only the leader or the program's owner can take it off." });
    res.json({});
  });

  return router;
}
