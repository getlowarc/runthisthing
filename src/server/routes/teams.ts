// Teams: the leader picks captains and edits or deletes the team, captains invite and remove members
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request } from "express";
import { report } from "../things.ts";
import { card, img } from "./programs.ts";

const rank = { leader: 3, captain: 2, member: 1 } as Record<string, number>;
const reserved = /^(admin|administrator|mod|moderator|moderators|staff|support|system|official|rtt|runthisthing|lowarc)$/i;

export function teams(db: D1Database, userId: (req: Request) => Promise<string | undefined>) {
  const router = Router();
  // the team, and your rank on it: 0 if you're not on it
  const where = async (req: Request) => {
    const me = await userId(req) ?? "";
    const team = await db.prepare("SELECT t.id, t.name, coalesce((SELECT role FROM team_members WHERE team = t.id AND person = ?2), '') AS role FROM teams t WHERE t.name = ?1")
      .bind(req.params.name, me).first<{ id: number; name: string; role: string }>();
    return team && { ...team, me, rank: rank[team.role] ?? 0 };
  };

  router.get("/teams", async (req, res) => {
    const me = await userId(req) ?? "";
    const [mine, invites] = await Promise.all([
      db.prepare("SELECT t.name, t.bio, m.role, (SELECT count(*) FROM team_members WHERE team = t.id) AS members FROM teams t JOIN team_members m ON m.team = t.id AND m.person = ? ORDER BY m.joined DESC").bind(me).all(),
      db.prepare("SELECT t.name, t.bio, i.created FROM team_invites i JOIN teams t ON t.id = i.team WHERE i.person = ? ORDER BY i.created DESC").bind(me).all(),
    ]);
    res.json({ teams: mine.results, invites: invites.results });
  });

  router.post("/teams", async (req, res) => {
    const me = await userId(req);
    if (!me) return void res.status(401).json({ error: "Sign in to make a team." });
    const { name, bio = "" } = req.body ?? {};
    if (typeof name !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/.test(name)) return void res.status(400).json({ error: "Names are 2 to 30 letters, numbers, - and _." });
    if (typeof bio !== "string" || bio.length > 200) return void res.status(400).json({ error: "That bio is too long." });
    if (reserved.test(name) || await db.prepare("SELECT 1 FROM people WHERE name = ?").bind(name).first()) return void res.status(409).json({ error: "That name is taken." });
    if (!await db.prepare("SELECT 1 FROM people WHERE id = ?").bind(me).first()) return void res.status(403).json({ error: "Pick a username first." });
    if ((await db.prepare("SELECT count(*) AS n FROM team_members WHERE person = ? AND role = 'leader'").bind(me).first<{ n: number }>())!.n >= 10) return void res.status(403).json({ error: "You can lead up to 10 teams." });
    try {
      await db.batch([
        db.prepare("INSERT INTO teams (name, bio) VALUES (?, ?)").bind(name, bio.trim()),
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
    const [info, members, programs, invited, invites, reported] = await Promise.all([
      db.prepare("SELECT name, bio, created FROM teams WHERE id = ?").bind(team.id).all(),
      db.prepare(`SELECT o.name, o.nick, m.role, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img FROM team_members m JOIN people o ON o.id = m.person
        WHERE m.team = ? ORDER BY CASE m.role WHEN 'leader' THEN 0 WHEN 'captain' THEN 1 ELSE 2 END, m.joined`).bind(team.id).all(),
      db.prepare(`SELECT ${card} FROM team_programs t JOIN programs p ON p.id = t.program WHERE t.team = ? AND p.private = 0 ORDER BY t.added DESC`).bind(team.id).all(),
      db.prepare("SELECT 1 FROM team_invites WHERE team = ? AND person = ?").bind(team.id, team.me).all(),
      db.prepare(`SELECT o.name, o.nick, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img FROM team_invites i JOIN people o ON o.id = i.person WHERE i.team = ? AND ? >= 2 ORDER BY i.created DESC`).bind(team.id, team.rank).all(),
      db.prepare("SELECT 1 FROM reports WHERE kind = 'team' AND target = CAST(? AS TEXT) AND person = ?").bind(String(team.id), team.me).all(),
    ]);
    res.json({ ...info.results[0] as object, role: team.role, invited: !!invited.results.length, reported: !!reported.results.length, members: members.results, programs: programs.results, invites: invites.results });
  });

  router.patch("/teams/:name", async (req, res) => {
    const team = await where(req), { bio } = req.body ?? {};
    if (typeof bio !== "string" || bio.length > 200) return void res.status(400).json({ error: "That bio is too long." });
    if (team?.rank !== 3) return void res.status(403).json({ error: "Only the leader can change that." });
    await db.prepare("UPDATE teams SET bio = ? WHERE id = ?").bind(bio.trim(), team.id).run();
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

  // not anyone who blocked you, or who you blocked
  router.post("/teams/:name/invites", async (req, res) => {
    const team = await where(req);
    if (!team || team.rank < 2) return void res.status(403).json({ error: "Only the leader and captains can invite people." });
    const who = await db.prepare(`SELECT id, EXISTS (SELECT 1 FROM team_members WHERE team = ?2 AND person = people.id) AS already,
      EXISTS (SELECT 1 FROM blocks WHERE person IN (?3, people.id) AND blocked IN (?3, people.id)) AS blocked FROM people WHERE name = ?1`)
      .bind(String(req.body?.name ?? ""), team.id, team.me).first<{ id: string; already: number; blocked: number }>();
    if (!who) return void res.status(404).json({ error: "Nobody has that username." });
    if (who.blocked) return void res.status(403).json({ error: "You can't invite them." });
    if (who.already) return void res.status(409).json({ error: "They're already on the team." });
    await db.prepare("INSERT INTO team_invites (team, person) VALUES (?, ?) ON CONFLICT DO NOTHING").bind(team.id, who.id).run();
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

  router.post("/teams/:name/join", async (req, res) => {
    const team = await where(req);
    if (!team) return void res.status(404).json({ error: "There's no team with that name." });
    const [joined] = await db.batch([
      db.prepare("INSERT INTO team_members (team, person) SELECT team, person FROM team_invites WHERE team = ? AND person = ?").bind(team.id, team.me),
      db.prepare("DELETE FROM team_invites WHERE team = ? AND person = ?").bind(team.id, team.me),
    ]);
    if (!joined!.meta.changes) return void res.status(403).json({ error: "Your invite is gone. Ask for a new one." });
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
      ? "The leader can't leave. Delete the team instead." : "You can't remove them." });
    res.json({});
  });

  router.put("/teams/:name/programs/:id", async (req, res) => {
    const team = await where(req);
    if (!team?.rank) return void res.status(403).json({ error: "Join the team first." });
    const { meta } = await db.prepare("INSERT INTO team_programs (team, program) SELECT ?, id FROM programs WHERE id = ? AND owner = ? AND private = 0 ON CONFLICT DO NOTHING").bind(team.id, req.params.id, team.me).run();
    if (!meta.changes && !await db.prepare("SELECT 1 FROM team_programs WHERE team = ? AND program = ?").bind(team.id, req.params.id).first())
      return void res.status(403).json({ error: "Only the program's owner can add it." });
    res.json({});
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
