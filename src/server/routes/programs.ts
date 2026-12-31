// Making, opening, saving and forking programs, suggesting changes to them, and who their developers are
import { randomBytes } from "node:crypto";
import type { D1Database } from "@cloudflare/workers-types";
import { json, Router, type NextFunction, type Request, type Response } from "express";
import { filesError, sameFiles } from "../../client/editor/files.ts";
import { merge } from "../../client/program/merge.ts";
import { addBlob, blobId, codeBlob, pictureBlob, readCode, readPicture, upload } from "../blobs.ts";
import { scan, onPage, checkSaved, checkSoon, hide as hideIt, show, unchecked } from "../pictures.ts";
import { poke, pokeAll } from "../live.ts";
import { counts, onlineTo, report, linked, yourOther } from "../things.ts";
import { privateId, privateName, slug } from "../../address.ts";
import { moderators } from "./reports.ts";
import { badName, clean, isBad, typed } from "../words.ts";
import { readSettings } from "../../programSettings.ts";

// biggest is for everyone, the server runs out of memory not far past it
const biggest = 5_000_000, perDay = 60, mostCheckpoints = 10, slowDown = { error: "That was too fast. Wait a second, then try again." };

/** The address of p's thumbnail, or nothing, like while it's held. It changes with each new one, so browsers can hold on to them */
export const img = "iif(p.held, '', coalesce('/api/programs/' || p.id || '/thumb?' || p.thumb, '')) AS img";
/** The same for a picture or banner on a profile or team, which can be one that hasn't been checked yet */
export const newImg = `iif(p.next_picture IS NULL OR p.held, ${img.replace(" AS img", "")}, '/api/programs/' || p.id || '/thumb?new=' || p.unchecked)`;
/** What kind of program p is, like pjs. Nothing on webpages */
export const type = "(SELECT type FROM blobs WHERE id = p.code) AS type";
/** Who made p: their username, and the nickname people see */
export const by = "(SELECT name FROM people WHERE id = p.owner) AS by, (SELECT nick FROM people WHERE id = p.owner) AS byNick";
/** Whether someone can see p at all. me is SQL for their id. Anything that shows a program needs this, or p.private = 0 */
export const canSee = (me: string) => `(p.private = 0 OR EXISTS (SELECT 1 FROM developers WHERE program = p.id AND person = ${me}))`;
/** For router.param, so a private program looks exactly like one that doesn't exist. Moderators get in while it's reported */
export const onlyVisible = (db: D1Database, userId: (req: Request) => Promise<string | undefined>, real = userId) => async (req: Request, res: Response, next: NextFunction, id: string) => {
  const found = await db.prepare(`SELECT 1 FROM programs p WHERE p.id = ?1 AND (${canSee("?2")} OR ?3 IN ${moderators} AND EXISTS (SELECT 1 FROM reports r WHERE r.closed IS NULL
    AND (r.kind = 'program' AND r.target = p.id OR r.kind = 'suggestion' AND r.target IN (SELECT CAST(id AS TEXT) FROM suggestions WHERE program = p.id))))`).bind(id, await userId(req) ?? "", await real(req) ?? "").first();
  if (found) next();
  else res.status(404).json({ error: "There's no program here. It might have been deleted." });
};
/** 1 when p is private, 2 when it's held for a moderator */
export const hidden = "p.private + p.held AS private";
/** What p's card shows */
export const card = `p.id, p.name, p.updated, ${hidden}, ${img}, ${type}, ${by},
  1 + (SELECT count(*) FROM likes WHERE program = p.id AND ${counts("likes.person")}) AS likes,
  (SELECT count(*) FROM programs WHERE forked_from = p.id AND private = 0) AS forks,
  (SELECT count(*) FROM developers WHERE program = p.id) AS developers`;

const week = 7 * 86400000, perPage = 24;
export const searchFrom = (q: unknown) => typeof q === "string" ? q.trim() : "";
/** Whether a column has the text in it. LIKE breaks in D1 when it's over 50 characters */
export const has = (column: string, text: string) => `instr(lower(${column}), lower(${text}))`;
// TODO: Trending and Top look at every program. Save the totals once that's slow
const trending = `(SELECT count(*) FROM likes WHERE program = p.id AND created > ?1 AND ${counts("likes.person")}) DESC,`;
const sorts = new Map<unknown, string>([["recent", ""], ["top", "likes DESC,"]]);

// a bad picture just gets skipped, it's not worth losing a save over
const thumbFrom = (body: any) => typeof body?.thumb === "string" && body.thumb.length < 1_000_000 && /^\/9j\/[\w+/]+=*$/.test(body.thumb) ? pictureBlob(body.thumb) : undefined;

const isBanner = (id: string) => `(EXISTS (SELECT 1 FROM people WHERE banner = ${id}) OR EXISTS (SELECT 1 FROM teams WHERE banner = ${id}))`;
/** SQL for a new thumbnail. at is when, check is what unchecked says, and hash is the picture's, or nothing to keep the old one. If it's public, the old one stays up until the new one is checked */
const setThumb = (at: string, check: string, hash: string) => `unchecked = ${check}, thumb = iif(${hash} IS NULL OR ${check} AND NOT private, thumb, ${at}), picture = iif(${check} AND NOT private, picture, coalesce(${blobId(hash)}, picture)), next_picture = iif(${check} AND NOT private, coalesce(${blobId(hash)}, next_picture), NULL)`;

/** wait is how long someone has to leave between saves, in milliseconds. Same for new programs and forks */
export function programs(db: D1Database, userId: (req: Request) => Promise<string | undefined>, wait = 1000, real = userId) {
  const router = Router();
  router.use(json({ limit: "11mb" }));

  // these two are for people who got invited, and they can't see it yet
  router.post("/:invite/join", async (req, res) => {
    const id = req.params.invite, person = await userId(req) ?? "";
    const [owns, joined] = await db.batch([
      db.prepare("UPDATE programs SET owner = ?2 WHERE id = ?1 AND (id, ?2) IN (SELECT program, person FROM invites) AND (id, ?2) IN (SELECT program, person FROM developers)").bind(id, person),
      db.prepare("INSERT INTO developers (program, person) SELECT program, person FROM invites WHERE program = ? AND person = ? ON CONFLICT DO NOTHING").bind(id, person),
      db.prepare("DELETE FROM invites WHERE program = ? AND person = ?").bind(id, person),
      // it comes off any team the new owner isn't on
      db.prepare("DELETE FROM team_programs WHERE program = ?1 AND team NOT IN (SELECT team FROM team_members WHERE person = (SELECT owner FROM programs WHERE id = ?1))").bind(id),
      // you can't give your own program a thumbs-up, so one from before doesn't count
      db.prepare("DELETE FROM likes WHERE program = ?1 AND person = ?2 AND (program, person) IN (SELECT program, person FROM developers)").bind(id, person),
    ]);
    if (!owns!.meta.changes && !joined!.meta.changes) return void res.status(403).json({ error: "That invite was canceled." });
    res.json({});
  });
  const takeOff = async (program: string, person: string) => {
    const done = await db.batch(["developers", "invites"].map(table =>
      db.prepare(`DELETE FROM ${table} WHERE program = ?1 AND person = ?2 AND person <> (SELECT owner FROM programs WHERE id = ?1)`).bind(program, person)));
    return done.some(d => d.meta.changes);
  };
  router.post("/:invite/leave", async (req, res) => {
    if (!await takeOff(req.params.invite, await userId(req) ?? "")) return void res.status(403).json({ error: "You aren't a collaborator here." });
    res.json({});
  });
  router.param("id", onlyVisible(db, userId, real));

  const nameFrom = (body: any) => typed(body?.name, 100);
  const named = (person: string) => db.prepare("SELECT 1 FROM people WHERE id = ?").bind(person).first();

  const paid = (person: string) => db.prepare("SELECT 1 FROM people WHERE id = ? AND paid > ?").bind(person, Date.now()).first(), upgrade = { error: "Upgrade to make private programs." };

  // ponytail: a burst sent all at once can slip a few past this. Make it a trigger if anyone does that
  const full = async (person: string) => (await db.prepare("SELECT count(*) AS n FROM programs WHERE owner = ? AND created > ?").bind(person, Date.now() - 86400000).first<{ n: number }>())!.n >= perDay;

  // apart, so you can save and then fork right away
  const lastMade = "SELECT max(created) AS last FROM programs WHERE owner = ?", lastSaved = "SELECT max(d.updated) AS last FROM developers d JOIN programs p ON p.id = d.program WHERE d.person = ? AND d.updated > p.created";
  const tooSoon = async (sql: string, person: string) => Math.max(0, Date.now() - ((await db.prepare(sql).bind(person).first<{ last: number | null }>())!.last ?? 0)) < wait; // the database can be a millisecond ahead

  const read = (files: any): { files?: string; error?: string } => {
    if (!files || typeof files !== "object" || Array.isArray(files)) return { error: "There aren't any files." };
    const error = filesError(Object.entries(files));
    if (error) return { error };
    const text = JSON.stringify(Object.fromEntries(Object.entries(files).sort(([a], [b]) => a < b ? -1 : 1))); // the same files always look the same
    return Buffer.byteLength(text) > biggest ? { error: "That's too big. All the files together can be about 5 MB." } : { files: text };
  };

  const canSave = (program: string, person?: string) => person && db.prepare("SELECT 1 FROM developers WHERE program = ? AND person = ?").bind(program, person).first();

  // opening name.runthisthing.dev/program-name in its own tab ends up here
  router.get("/at/:by/:slug", async (req, res) => {
    const hidden = privateId(req.params.by);
    if (hidden) return void res.redirect("/program/" + hidden);
    const { results } = await db.prepare("SELECT id, name FROM programs WHERE private = 0 AND owner = (SELECT id FROM people WHERE name = ?) ORDER BY created").bind(req.params.by).all<{ id: string; name: string }>();
    const [found, another] = results.filter(p => slug(p.name) === req.params.slug.normalize());
    // "My Game" and "My Game!" have the same address, so there's no telling which one it was
    res.redirect(another ? "/profile/" + req.params.by : found ? "/program/" + found.id : "/");
  });

  router.post("/", async (req, res) => {
    const person = await userId(req);
    if (!person) return void res.status(401).json({ error: "Sign in to save." });
    const [username, soon, tooMany] = await Promise.all([named(person), tooSoon(lastMade, person), full(person)]);
    if (!username) return void res.status(403).json({ error: "Pick a username first." });
    if (soon) return void res.status(429).json(slowDown);
    if (tooMany) return void res.status(429).json({ error: `You can make ${perDay} programs a day, counting forks. Try again tomorrow.` });
    const name = nameFrom(req.body);
    if (!name) return void res.status(400).json({ error: "Names are 1 to 100 letters." });
    if (isBad(name)) return void res.status(400).json({ error: badName });
    const { files, error } = read(req.body?.files), hide = req.body?.private === true;
    if (error) return void res.status(400).json({ error });
    if (hide && !await paid(person)) return void res.status(403).json(upgrade);

    const id = randomBytes(6).toString("hex"), now = Date.now(), code = codeBlob(files!), thumb = thumbFrom(req.body);
    await upload(db, code, thumb);
    await db.batch([
      addBlob(db, code),
      ...thumb ? [addBlob(db, thumb)] : [],
      db.prepare(`INSERT INTO programs (id, owner, name, created, updated, thumb, code, picture, private, unchecked, next_picture) VALUES (?1, ?2, ?3, ?4, ?4, iif(?9 AND NOT ?8, NULL, ?5), ${blobId("?6")}, iif(?9 AND NOT ?8, NULL, ${blobId("?7")}), ?8, ?9, iif(?9 AND NOT ?8, ${blobId("?7")}, NULL))`).bind(id, person, name, now, thumb ? now : null, code.hash, thumb?.hash ?? null, +hide, unchecked(now)),
    ]);
    checkSoon(db, id);
    res.status(201).json({ id, updated: now });
  });

  // ?q= only finds programs with that in the name. TODO: search the code and docs too?
  router.get("/", async (req, res) => {
    const sort = sorts.get(req.query.sort) ?? trending;
    const page = Math.min(Math.max(Math.trunc(Number(req.query.page)) || 0, 0), 1000);
    const { results } = await db.prepare(`SELECT ${card} FROM programs p WHERE p.private = 0 AND (?4 = '' OR ${has("p.name", "?4")}) AND (?5 = '' OR coalesce(${type.replace(" AS type", "")}, 'webpage') = ?5) ORDER BY ${sort} p.created DESC, p.id LIMIT ?2 OFFSET ?3`)
      .bind(Date.now() - week, perPage + 1, page * perPage, searchFrom(req.query.q), searchFrom(req.query.type)).all();
    res.json({ programs: results.slice(0, perPage), more: results.length > perPage });
  });

  // the ones you gave a thumbs-up, for only you
  router.get("/liked", async (req, res) => {
    const { results } = await db.prepare(`SELECT ${card} FROM likes l JOIN programs p ON p.id = l.program WHERE l.person = ?1 AND ${canSee("?1")} ORDER BY l.created DESC LIMIT 1000`).bind(await userId(req) ?? "").all();
    res.json(results);
  });

  router.get("/invites", async (req, res) => {
    const { results } = await db.prepare(`SELECT p.id, p.name, i.created, iif(p.private, '', ${img.replace(" AS img", "")}) AS img, iif(p.private, NULL, ${type.replace(" AS type", "")}) AS type, o.name AS by, o.nick AS byNick, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS byImg, EXISTS (SELECT 1 FROM developers WHERE program = p.id AND person = i.person) AS owning FROM invites i JOIN programs p ON p.id = i.program JOIN people o ON o.id = p.owner WHERE i.person = ? ORDER BY i.created DESC`)
      .bind(await userId(req) ?? "").all();
    res.json(results);
  });

  router.get("/:id", async (req, res) => {
    const { id } = req.params;
    const person = userId(req), mine = async (sql: string) => db.prepare(sql).bind(id, await person ?? "").first();
    const [program, code, developer, liked, reported] = await Promise.all([db.prepare(`
      SELECT p.id, p.name, p.created, p.updated, p.owner, p.settings, ${hidden}, p.is_fork AS isFork, f.code <> p.forked_code AS behind, ${img}, o.name AS by, o.nick AS byNick, o.joined AS since,
        (SELECT count(*) FROM programs WHERE forked_from = p.id AND private = 0) AS forks, f.id AS fromId, f.name AS fromName, fo.name AS fromBy, fo.nick AS fromNick,
        (SELECT count(*) FROM suggestions WHERE program = p.id AND closed IS NULL) AS suggestions,
        EXISTS (SELECT 1 FROM suggestions WHERE program = p.id) AS everSuggested,
        (SELECT note FROM suggestions WHERE fork = p.id AND closed IS NULL) AS suggested,
        1 + (SELECT count(*) FROM likes WHERE program = p.id AND (person = ?2 OR ${counts("likes.person")})) AS likes,
        (SELECT count(*) FROM comments WHERE program = p.id AND deleted = 0) AS comments,
        (SELECT count(*) FROM developers WHERE program = p.id) AS developers, ${isBanner("p.id")} AS banner, (o.paid > ?3 OR EXISTS (SELECT 1 FROM versions WHERE program = p.id)) AS history
      FROM programs p JOIN people o ON o.id = p.owner LEFT JOIN programs f ON f.id = p.forked_from AND (f.private = 0 OR EXISTS (SELECT 1 FROM developers WHERE program = f.id AND person = ?2)) LEFT JOIN people fo ON fo.id = f.owner
      WHERE p.id = ?1`).bind(id, await person ?? "", Date.now()).first<{ owner?: string; settings: string | null; private: number; by: string; history: number }>(),
      readCode(db, "SELECT code FROM programs WHERE id = ?", id),
      mine("SELECT 1 FROM developers WHERE program = ? AND person = ?"),
      mine("SELECT 1 FROM likes WHERE program = ? AND person = ?"),
      mine("SELECT 1 FROM reports WHERE kind = 'program' AND target = ? AND person = ? AND closed IS NULL"),
    ]);
    if (!program) return void res.status(404).json({ error: "There's no program here. It might have been deleted." });
    const isOwner = program.owner === await person;
    delete program.owner;
    res.json({ ...program, settings: readSettings(JSON.parse(program.settings ?? "{}")), runsAt: program.private ? privateName(id) : program.by, isOwner, canSave: !!developer, history: !!developer && !!program.history, liked: !!liked, reported: !!reported, files: JSON.parse(code?.text ?? "{}") });
  });

  router.get("/:id/thumb", async (req, res) => {
    const isNew = req.query.new !== undefined, picture = isNew ? `iif(private = 0 AND ${onPage("programs.id")}, coalesce(next_picture, picture), picture)` : "picture";
    const [found, open] = await Promise.all([readPicture(db, `SELECT ${picture} FROM programs WHERE id = ?`, req.params.id),
      db.prepare(`SELECT hash FROM blobs WHERE id = (SELECT ${picture} FROM programs WHERE id = ? AND private = 0)`).bind(req.params.id).first<{ hash: string }>()]);
    if (!found || open && !await scan(open.hash, found)) return void res.sendStatus(404);
    res.set({ "Cache-Control": open && !isNew ? "public, max-age=86400" : "no-store", "X-Content-Type-Options": "nosniff" }).type("jpeg").send(found);
  });

  // a sharper picture for a banner. The code stays the same, so it doesn't count as a save
  router.put("/:id/thumb", async (req, res) => {
    const { id } = req.params, person = await userId(req), thumb = thumbFrom(req.body), now = Date.now();
    if (!person) return void res.status(401).json({ error: "Sign in first." });
    if (!thumb) return void res.status(400).json({ error: "That request doesn't look right." });
    const can = "EXISTS (SELECT 1 FROM developers WHERE program = ?1 AND person = ?2)";
    const found = await db.prepare(`SELECT max(coalesce(thumb, 0), unchecked) AS last FROM programs WHERE id = ?1 AND ${can} AND ${isBanner("?1")}`).bind(id, person).first<{ last: number }>();
    if (!found) return void res.status(403).json({ error: "You can't save to this program." });
    if (now - found.last < wait) return void res.status(429).json(slowDown);
    await upload(db, thumb);
    await db.batch([addBlob(db, thumb, can, id, person), db.prepare(`UPDATE programs SET ${setThumb("?3", "?4", "?5")} WHERE id = ?1 AND ${can}`).bind(id, person, now, unchecked(now), thumb.hash)]);
    res.json({});
  });

  router.put("/:id/like", async (req, res) => {
    const { id } = req.params, person = await userId(req);
    if (!person) return void res.status(401).json({ error: "Sign in to give a thumbs-up." });
    if (!await named(person)) return void res.status(403).json({ error: "Pick a username first." });
    if (await canSave(id, person)) return void res.status(403).json({ error: "You can't give your own program a thumbs-up." });
    if (await db.prepare(`SELECT 1 FROM developers d WHERE program = ?1 AND ${linked("d.person", "?2")}`).bind(id, person).first()) return void res.status(403).json({ error: yourOther });
    await db.prepare("INSERT INTO likes (program, person) SELECT id, ?2 FROM programs WHERE id = ?1 ON CONFLICT DO NOTHING").bind(id, person).run();
    res.json({});
  });
  router.delete("/:id/like", async (req, res) => {
    await db.prepare("DELETE FROM likes WHERE program = ? AND person = ?").bind(req.params.id, await userId(req) ?? "").run();
    res.json({});
  });

  // goes first on your profile
  const pin = (pinned: number) => async (req: Request, res: Response) => {
    const { meta } = await db.prepare("UPDATE developers SET pinned = ? WHERE program = ? AND person = ?").bind(pinned, String(req.params.id), await userId(req) ?? "").run();
    if (!meta.changes) return void res.status(403).json({ error: "You can only pin programs you're a collaborator on." });
    res.json({});
  };
  router.put("/:id/pin", pin(1));
  router.delete("/:id/pin", pin(0));

  router.post("/:id/report", async (req, res) => {
    await report(db, res, "program", req.params.id, await userId(req), req.body);
  });

  router.get("/:id/forks", async (req, res) => {
    const { results } = await db.prepare(`SELECT ${card} FROM programs p WHERE p.forked_from = ?1 AND ${canSee("?2")} ORDER BY p.updated DESC LIMIT 500`).bind(req.params.id, await userId(req) ?? "").all();
    res.json(results);
  });

  // what the fork started from and what the original is now, for putting its changes in
  router.get("/:id/original", async (req, res) => {
    const { id } = req.params, person = await userId(req);
    if (!await canSave(id, person)) return void res.status(403).json({ error: "Only the fork's collaborators can do that." });
    const from = await db.prepare(`SELECT p.id, p.updated FROM programs p WHERE p.id = (SELECT forked_from FROM programs WHERE id = ?1) AND ${canSee("?2")}`).bind(id, person!).first<{ id: string; updated: number }>();
    if (!from) return void res.status(404).json({ error: "The original isn't here anymore." });
    const [base, files] = await Promise.all([readCode(db, "SELECT forked_code FROM programs WHERE id = ?", id), readCode(db, "SELECT code FROM programs WHERE id = ?", from.id)]);
    res.json({ updated: from.updated, base: JSON.parse(base?.text ?? "{}"), files: JSON.parse(files?.text ?? "{}") });
  });

  // files are only sent if you changed something before forking. base is what you changed, since the original might be newer by now
  router.post("/:id/fork", async (req, res) => {
    const from = req.params.id;
    const person = await userId(req);
    if (!person) return void res.status(401).json({ error: "Sign in to fork." });
    const [username, soon, tooMany] = await Promise.all([named(person), tooSoon(lastMade, person), full(person)]);
    if (!username) return void res.status(403).json({ error: "Pick a username first." });
    if (soon) return void res.status(429).json(slowDown);
    if (tooMany) return void res.status(429).json({ error: `You can make ${perDay} programs a day, counting forks. Try again tomorrow.` });
    if (await db.prepare("SELECT 1 FROM programs WHERE id = ? AND private = 1").bind(from).first()) return void res.status(403).json({ error: "Private programs can't be forked." });
    const { files, error } = req.body?.files ? read(req.body.files) : {};
    const base = files && req.body.base ? read(req.body.base) : {};
    if (error || base.error) return void res.status(400).json({ error: error ?? base.error });

    const id = randomBytes(6).toString("hex"), now = Date.now(), thumb = thumbFrom(req.body);
    const root = files ? (await readCode(db, "SELECT code FROM programs WHERE id = ?", from))?.root : undefined;
    const make = async (root?: Parameters<typeof codeBlob>[1]) => {
      const code = files ? codeBlob(files, root) : undefined, was = base.files ? codeBlob(base.files, root) : undefined;
      await upload(db, code, was, thumb);
      // a fork of a fork keeps the name, so they don't stack up
      // without files, it's the same code as the original, so there's nothing to store
      return (await db.batch([
        ...[code, was, thumb].filter(b => !!b).map(b => addBlob(db, b, "EXISTS (SELECT 1 FROM programs WHERE id = ?1 AND private = 0)", from)),
        db.prepare(`INSERT INTO programs (id, owner, name, forked_from, is_fork, created, updated, thumb, code, forked_code, picture, settings, unchecked, next_picture)
          SELECT ?1, ?2, iif(name LIKE 'Fork of "%', name, 'Fork of "' || substr(name, 1, 90) || '"'), id, 1, ?3, ?3, iif(?5 IS NULL OR ?8, thumb, ?3), coalesce(${blobId("?6")}, code), coalesce(${blobId("?7")}, code), coalesce(iif(?8, NULL, ${blobId("?5")}), picture), settings, ?8, iif(?8, ${blobId("?5")}, NULL) FROM programs WHERE id = ?4 AND private = 0`)
          .bind(id, person, now, from, thumb?.hash ?? null, code?.hash ?? null, was?.hash ?? null, unchecked(now)),
      ])).at(-1)!;
    };
    // if the original was saved just now, the code this builds on might be gone, so then it goes in whole
    const made = await make(root).catch(error => { if (!root) throw error; return make(); });
    if (!made.meta.changes) return void res.status(404).json({ error: "There's no program here. It might have been deleted." });
    checkSoon(db, id);
    await pokeAll(db, "SELECT person FROM developers WHERE program = ? AND person <> ?", from, person);
    res.status(201).json({ id, updated: now });
  });

  router.patch("/:id", async (req, res) => {
    if (typeof req.body?.private === "boolean") {
      const { id } = req.params, me = await userId(req) ?? "", hide = req.body.private as boolean;
      if (!await db.prepare("SELECT 1 FROM programs WHERE id = ? AND owner = ?").bind(id, me).first()) return void res.status(403).json({ error: "Only the owner can do that." });
      if (await db.prepare("SELECT 1 FROM programs WHERE id = ? AND held = 1").bind(id).first()) return void res.status(403).json({ error: "A moderator has to look at this first." });
      if (hide && !await paid(me)) return void res.status(403).json(upgrade);
      const nowHidden = "?1 IN (SELECT id FROM programs WHERE private = 1)";
      await db.batch([
        db.prepare(`UPDATE programs SET ${hide ? hideIt : show} WHERE id = ? AND owner = ? AND private = ?`).bind(id, me, +!hide),
        // these would keep showing its picture to everyone
        ...["people", "teams"].flatMap(t => ["picture", "banner"].map(c => db.prepare(`UPDATE ${t} SET ${c} = NULL WHERE ${c} = ?1 AND ${nowHidden}`).bind(id))),
        db.prepare(`DELETE FROM team_programs WHERE program = ?1 AND ${nowHidden}`).bind(id),
      ]);
      if (!hide) checkSoon(db, id);
      return void res.json({});
    }
    const name = nameFrom(req.body);
    if (!name) return void res.status(400).json({ error: "Names are 1 to 100 letters." });
    if (isBad(name)) return void res.status(400).json({ error: badName });
    const { meta } = await db.prepare("UPDATE programs SET name = ? WHERE id = ? AND owner = ?").bind(name, req.params.id, await userId(req) ?? "").run();
    if (!meta.changes) return void res.status(403).json({ error: "Only the owner can rename this." });
    res.json({ name });
  });

  // doesn't count as a save, so it never gets in the way of anyone's unsaved code
  router.put("/:id/settings", async (req, res) => {
    const settings = readSettings(req.body);
    if (!await canSave(req.params.id, await userId(req))) return void res.status(403).json({ error: "Only the collaborators can change this." });
    await db.prepare("UPDATE programs SET settings = ? WHERE id = ?").bind(JSON.stringify(settings), req.params.id).run();
    res.json(settings);
  });

  router.delete("/:id", async (req, res) => {
    const { meta } = await db.prepare("DELETE FROM programs WHERE id = ? AND owner = ?").bind(req.params.id, await userId(req) ?? "").run();
    if (!meta.changes) return void res.status(403).json({ error: "Only the owner can delete this." });
    res.json({});
  });

  router.post("/:id/suggest", async (req, res) => {
    const fork = req.params.id;
    const person = await userId(req);
    if (!await canSave(fork, person)) return void res.status(403).json({ error: "Only the fork's collaborators can do that." });
    const note = clean(typed(req.body?.note, 500));
    if (!note || note.length > 500) return void res.status(400).json({ error: "Say what you changed, in 500 letters or less." });

    const [from, base, code] = await Promise.all([
      db.prepare(`SELECT p.id AS program FROM programs p WHERE p.id = (SELECT forked_from FROM programs WHERE id = ?1) AND ${canSee("?2")}`).bind(fork, person!).first<{ program: string }>(),
      ...["forked_code", "code"].map(c => readCode(db, `SELECT ${c} FROM programs WHERE id = ?`, fork)),
    ] as const);
    if (!from) return void res.status(400).json({ error: "The original isn't here anymore." });
    const map = (code?: { text: string }) => new Map<string, string>(Object.entries(JSON.parse(code?.text ?? "{}")));
    if (sameFiles(map(base), map(code))) return void res.status(400).json({ error: "You haven't changed anything yet." });

    const sent = await db.prepare(`
      INSERT INTO suggestions (program, fork, person, note, code, created, updated) SELECT ?1, ?2, ?3, ?4, (SELECT code FROM programs WHERE id = ?2), ?5, ?5
      WHERE NOT EXISTS (SELECT 1 FROM blocks JOIN programs p ON p.owner = blocks.person WHERE p.id = ?1 AND blocks.blocked = ?3) -- they blocked you
      ON CONFLICT (fork) WHERE closed IS NULL DO UPDATE SET person = ?3, note = ?4, code = excluded.code, updated = max(?5, updated + 1) RETURNING id`)
      .bind(from.program, fork, person, note, Date.now()).first<{ id: number }>();
    if (!sent) return void res.status(403).json({ error: "You can't send suggestions here." });
    await pokeAll(db, "SELECT person FROM developers WHERE program = ? AND person <> ?", from.program, person);
    res.status(201).json({ program: from.program, id: sent.id });
  });

  router.get("/:id/suggestions", async (req, res) => {
    const { results } = await db.prepare(`
      SELECT s.id, s.note, s.updated, s.closed, s.accepted, o.name AS by, o.nick AS byNick FROM suggestions s JOIN people o ON o.id = s.person
      WHERE s.program = ? ORDER BY s.closed IS NOT NULL, s.updated DESC LIMIT 500`).bind(req.params.id).all();
    res.json(results);
  });

  router.get("/:id/suggestions/:n", async (req, res) => {
    const { id, n } = req.params;
    const found = await db.prepare(`
      SELECT s.id, s.note, s.updated, s.closed, s.accepted, s.person, o.name AS by, o.nick AS byNick, s.fork AS forkId
      FROM suggestions s JOIN people o ON o.id = s.person
      WHERE s.program = ? AND s.id = ?`).bind(id, n).first<{ person?: string; forkId: string; closed: number | null }>();
    if (!found) return void res.status(404).json({ error: "There's no suggestion here. It might have been taken back." });
    const me = await userId(req), isMine = found.person === me;
    const reported = !!await db.prepare("SELECT 1 FROM reports WHERE kind = 'suggestion' AND target = ? AND person = ? AND closed IS NULL").bind(n, me ?? "").first();
    delete found.person;
    const [files, base] = found.closed ? [] : await Promise.all([readCode(db, "SELECT code FROM suggestions WHERE id = ?", n), readCode(db, "SELECT forked_code FROM programs WHERE id = ?", found.forkId)]);
    res.json({ ...found, isMine, reported, files: JSON.parse(files?.text ?? "{}"), base: JSON.parse(base?.text ?? "{}") });
  });

  router.post("/:id/suggestions/:n/report", async (req, res) => {
    const { id, n } = req.params;
    if (!await db.prepare("SELECT 1 FROM suggestions WHERE program = ? AND id = ?").bind(id, n).first()) return void res.status(404).json({ error: "There's no suggestion here. It might have been taken back." });
    await report(db, res, "suggestion", n, await userId(req), req.body);
  });

  router.post("/:id/suggestions/:n/close", async (req, res) => {
    const { meta } = await db.prepare(`
      UPDATE suggestions SET closed = ?1, code = NULL WHERE program = ?2 AND id = ?3 AND closed IS NULL
        AND (person = ?4 OR EXISTS (SELECT 1 FROM developers WHERE program = ?2 AND person = ?4))`).bind(Date.now(), req.params.id, req.params.n, await userId(req) ?? "").run();
    if (!meta.changes) return void res.status(403).json({ error: "It's already closed, or you can't close it." });
    res.json({});
  });

  router.get("/:id/developers", async (req, res) => {
    const me = await userId(req) ?? "";
    const [people, invited, you] = await Promise.all([
      db.prepare(`SELECT o.name, o.nick, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img, ${onlineTo("o", "?2")} AS online, o.id = p.owner AS isOwner, d.updated, ?2 IN (p.owner, o.id) AND EXISTS (SELECT 1 FROM invites WHERE program = p.id AND person = o.id) AS offered FROM developers d JOIN people o ON o.id = d.person JOIN programs p ON p.id = d.program WHERE d.program = ?1 ORDER BY d.updated DESC, o.name`).bind(req.params.id, me).all(),
      db.prepare(`SELECT o.name, o.nick, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img FROM invites i JOIN people o ON o.id = i.person JOIN programs p ON p.id = i.program WHERE p.id = ?1 AND p.owner = ?2 AND o.id NOT IN (SELECT person FROM developers WHERE program = ?1) ORDER BY i.created`).bind(req.params.id, me).all(),
      db.prepare("SELECT 1 FROM invites WHERE program = ? AND person = ?").bind(req.params.id, me).first(),
    ]);
    res.json({ people: people.results, invited: invited.results, invitedYou: !!you });
  });

  router.post("/:id/developers", async (req, res) => {
    const { id } = req.params;
    const me = await userId(req) ?? "";
    if (!await db.prepare("SELECT 1 FROM programs WHERE id = ? AND owner = ?").bind(id, me).first()) return void res.status(403).json({ error: "Only the owner can invite people." });
    const names = req.body?.names;
    if (!Array.isArray(names) || !names.length || names.length > 50 || names.some(n => typeof n !== "string")) return void res.status(400).json({ error: "Invite 1 to 50 people at a time." });
    const { results: who } = await db.prepare(`
      SELECT id, name, id IN (SELECT person FROM developers WHERE program = ?1) AS already, id IN (SELECT person FROM invites WHERE program = ?1) AS invited,
        EXISTS (SELECT 1 FROM blocks WHERE person IN (?3, people.id) AND blocked IN (?3, people.id)) AS blocked,
        (SELECT count(*) FROM (SELECT person FROM developers WHERE program = ?1 UNION SELECT person FROM invites WHERE program = ?1)) AS total
      FROM people WHERE name IN (SELECT value FROM json_each(?2))`).bind(id, JSON.stringify(names), me).all<{ id: string; name: string; already: number; invited: number; blocked: number; total: number }>();
    if (who.length < new Set(names.map(n => n.toLowerCase())).size) return void res.status(404).json({ error: "Nobody has that username." });
    const blocked = who.find(p => p.blocked), already = who.find(p => p.already);
    if (blocked) return void res.status(403).json({ error: `You can't invite ${blocked.name}.` });
    if (already) return void res.status(409).json({ error: `${already.name} is already a collaborator.` });
    if (who[0]!.total + who.filter(p => !p.invited).length > 50) return void res.status(400).json({ error: "A program can have 50 collaborators." });
    await db.prepare("INSERT INTO invites (program, person, created) SELECT ?1, value, ?3 FROM json_each(?2) WHERE value NOT IN (SELECT person FROM developers WHERE program = ?1) ON CONFLICT DO NOTHING").bind(id, JSON.stringify(who.map(p => p.id)), Date.now()).run();
    poke(...who.map(p => p.id));
    res.status(201).json({});
  });

  // an invite for someone who's already a developer is to be the owner, one at a time. Saying yes is the same as joining
  const offers = "DELETE FROM invites WHERE program = ?1 AND person IN (SELECT person FROM developers WHERE program = ?1)";
  router.put("/:id/owner", async (req, res) => {
    const { id } = req.params, me = await userId(req) ?? "";
    if (!await db.prepare("SELECT 1 FROM programs WHERE id = ? AND owner = ?").bind(id, me).first()) return void res.status(403).json({ error: "Only the owner can do that." });
    const who = await db.prepare(`SELECT o.id FROM developers d JOIN people o ON o.id = d.person WHERE d.program = ?1 AND o.name = ?2 AND o.id <> ?3
      AND NOT EXISTS (SELECT 1 FROM blocks WHERE person IN (?3, o.id) AND blocked IN (?3, o.id))`).bind(id, String(req.body?.name ?? ""), me).first<{ id: string }>();
    if (!who) return void res.status(403).json({ error: "You can't make them the owner." });
    await db.batch([db.prepare(offers).bind(id), db.prepare("INSERT INTO invites (program, person, created) VALUES (?, ?, ?)").bind(id, who.id, Date.now())]);
    poke(who.id);
    res.json({});
  });
  router.delete("/:id/owner", async (req, res) => {
    await db.prepare(`${offers} AND ?2 IN (person, (SELECT owner FROM programs WHERE id = ?1))`).bind(req.params.id, await userId(req) ?? "").run();
    res.json({});
  });

  router.delete("/:id/developers/:name", async (req, res) => {
    const { id, name } = req.params;
    const who = await db.prepare("SELECT o.id, p.owner FROM people o, programs p WHERE o.name = ? AND p.id = ?").bind(name, id).first<{ id: string; owner: string }>();
    if (!who || who.owner !== await userId(req)) return void res.status(403).json({ error: "Only the owner can do that." });
    if (!await takeOff(id, who.id)) return void res.status(404).json({ error: "They aren't a collaborator here." });
    res.json({});
  });

  const keeps = (program: string) => db.prepare("SELECT 1 FROM people WHERE id = (SELECT owner FROM programs WHERE id = ?) AND paid > ?").bind(program, Date.now()).first();

  // only for developers, since people take things out of their code for a reason
  router.use("/:id/versions", async (req, res, next) => {
    if (await canSave(req.params.id, await userId(req))) next();
    else res.status(403).json({ error: "Only its collaborators can see old versions." });
  });
  const version = "SELECT v.id, v.created, v.checkpoint, o.name AS by, o.nick AS byNick FROM versions v LEFT JOIN people o ON o.id = v.person WHERE v.program = ?1";
  router.get("/:id/versions", async (req, res) => {
    const { results } = await db.prepare(`${version} ORDER BY v.checkpoint, v.id DESC`).bind(req.params.id).all();
    res.json({ versions: results, most: await keeps(req.params.id) ? mostCheckpoints : 0 });
  });
  router.post("/:id/versions", async (req, res) => {
    const { id } = req.params, has = "SELECT 1 FROM versions WHERE program = p.id AND checkpoint = 1";
    if (!await keeps(id)) return void res.status(403).json({ error: "The owner has to upgrade to save checkpoints." });
    const { meta } = await db.prepare(`INSERT INTO versions (program, code, person, created, checkpoint) SELECT p.id, p.code, ?2, ?3, 1 FROM programs p
      WHERE p.id = ?1 AND NOT EXISTS (${has} AND code = p.code) AND (SELECT count(*) FROM (${has})) < ?4`).bind(id, (await userId(req))!, Date.now(), mostCheckpoints).run();
    if (meta.changes) return void res.status(201).json({});
    const same = await db.prepare(`SELECT 1 FROM programs p WHERE p.id = ? AND EXISTS (${has} AND code = p.code)`).bind(id).first();
    res.status(409).json({ error: same ? "You already have a checkpoint of this." : `You have ${mostCheckpoints} checkpoints. Delete one first.` });
  });
  router.get("/:id/versions/:n", async (req, res) => {
    const { id, n } = req.params;
    const [found, code] = await Promise.all([db.prepare(version.replace(" FROM", ", ?3 IN (v.person, (SELECT owner FROM programs WHERE id = ?1)) AS canDelete FROM") + " AND v.id = ?2").bind(id, n, (await userId(req))!).first(), readCode(db, "SELECT code FROM versions WHERE program = ? AND id = ?", id, n)]);
    if (!found || !code) return void res.status(404).json({ error: "That version isn't here anymore." });
    res.json({ ...found, files: JSON.parse(code.text) });
  });
  router.delete("/:id/versions/:n", async (req, res) => {
    const { meta } = await db.prepare("DELETE FROM versions WHERE program = ?1 AND id = ?2 AND ?3 IN (person, (SELECT owner FROM programs WHERE id = ?1))").bind(req.params.id, req.params.n, await userId(req) ?? "").run();
    if (!meta.changes) return void res.status(403).json({ error: "Only the owner and whoever saved it can delete it." });
    res.json({});
  });

  // base is the save you started from. If it's not the newest one, another developer or another tab saved since.
  // accepting a suggestion sends its id, and seen is which version of it you looked at.
  // original is which version of the original got put into a fork
  router.put("/:id/files", async (req, res) => {
    const { id } = req.params, base = req.body?.base;
    const suggestion = Number(req.body?.suggestion) || null, seen = Number(req.body?.seen) || 0, original = Number(req.body?.original) || null;
    const person = await userId(req);
    if (!person) return void res.status(401).json({ error: "Sign in to save." });
    const newest = () => db.prepare("SELECT p.updated, p.owner FROM programs p JOIN developers d ON d.program = p.id WHERE p.id = ? AND d.person = ?").bind(id, person).first<{ updated: number; owner: string }>();
    const clash = (updated: number) => void res.status(409).json({ error: "This was saved somewhere else since you opened it.", updated });

    const [program, forked, soon, keep] = await Promise.all([newest(), readCode(db, "SELECT forked_code FROM programs WHERE id = ?", id), tooSoon(lastSaved, person), keeps(id)]);
    if (!program) return void res.status(403).json({ error: "You can't save to this program." });
    if (program.updated !== base) return clash(program.updated);
    const { files, error } = read(req.body?.files);
    if (error) return void res.status(400).json({ error });
    if (suggestion && !await db.prepare("SELECT 1 FROM suggestions WHERE id = ? AND program = ? AND updated = ? AND closed IS NULL").bind(suggestion, id, seen).first())
      return void res.status(409).json({ error: "This suggestion changed or got closed. Reload to see it." });

    // old versions only store what's different too
    const start = keep ? await readCode(db, "SELECT code FROM programs WHERE id = ?", id) : forked;
    const code = codeBlob(files!, start?.root), thumb = thumbFrom(req.body);
    // nothing to save, so nobody else with it open gets told there's a newer one
    if (!suggestion && !original && !thumb && await db.prepare(`SELECT 1 FROM programs WHERE id = ?1 AND code = ${blobId("?2")}`).bind(id, code.hash).first()) return void res.json({ updated: base });
    if (soon) return void res.status(429).json(slowDown);

    // a suggestion that's already sent gets the original's changes too, or it would undo them. Only those, not what the fork hasn't sent
    const sent = original && await db.prepare("SELECT id, updated FROM suggestions WHERE fork = ? AND closed IS NULL").bind(id).first<{ id: number; updated: number }>();
    let newer: ReturnType<typeof codeBlob> | undefined;
    if (sent) {
      const [was, theirs] = await Promise.all([readCode(db, "SELECT code FROM suggestions WHERE id = ?", sent.id), readCode(db, "SELECT code FROM programs WHERE id = (SELECT forked_from FROM programs WHERE id = ?)", id)]);
      const [from, now, to] = [forked, was, theirs].map(c => new Map<string, string>(Object.entries(JSON.parse(c?.text ?? "{}"))));
      newer = codeBlob(JSON.stringify(Object.fromEntries(merge(from!, now!, to!, "now").files)), forked?.root);
    }

    await upload(db, code, thumb, newer);
    // checked again in here, in case two people save at once
    const at = Math.max(Date.now(), base + 1);
    const unchanged = `EXISTS (SELECT 1 FROM programs WHERE id = ?1 AND updated = ?2)
      AND (?5 IS NULL OR EXISTS (SELECT 1 FROM suggestions WHERE id = ?5 AND program = ?1 AND updated = ?6 AND closed IS NULL))
      AND (?7 IS NULL OR EXISTS (SELECT 1 FROM programs p JOIN programs f ON f.forked_from = p.id WHERE f.id = ?1 AND p.updated = ?7 AND ${canSee("?4")}))`;
    const all = [id, base, at, person, suggestion, seen, original];
    const done = await db.batch([
      ...[code, thumb, newer].filter(b => !!b).map(b => addBlob(db, b, unchanged, ...all)),
      // the trigger gets rid of the one before it
      ...keep ? [db.prepare(`INSERT INTO versions (program, code, person, created, checkpoint) SELECT id, code, (SELECT person FROM developers WHERE program = ?1 AND updated = ?2 LIMIT 1), ?2, 0 FROM programs WHERE id = ?1 AND code <> ${blobId("?8")} AND ${unchanged}`).bind(...all, code.hash)] : [],
      db.prepare(`UPDATE developers SET updated = ?3 WHERE program = ?1 AND person = ?4 AND ${unchanged}`).bind(...all),
      // the fork's next suggestion starts from here
      db.prepare(`UPDATE programs SET forked_code = (SELECT code FROM suggestions WHERE id = ?5) WHERE id = (SELECT fork FROM suggestions WHERE id = ?5) AND ${unchanged}`).bind(...all),
      ...sent && newer ? [db.prepare(`UPDATE suggestions SET code = ${blobId("?8")}, updated = max(?3, updated + 1) WHERE id = ?9 AND updated = ?10 AND closed IS NULL AND ${unchanged}`).bind(...all, newer.hash, sent.id, sent.updated)] : [],
      // same for a fork that got the original's changes
      ...original ? [
        db.prepare(`UPDATE programs SET forked_code = (SELECT code FROM programs WHERE id = (SELECT forked_from FROM programs WHERE id = ?1)) WHERE id = ?1 AND ${unchanged}`).bind(...all),
      ] : [],
      db.prepare(`UPDATE programs SET updated = ?3, code = ${blobId("?9")}, ${setThumb("?3", "?10", "?8")} WHERE id = ?1 AND ${unchanged}`).bind(...all, thumb?.hash ?? null, code.hash, unchecked(at)),
      db.prepare("UPDATE suggestions SET closed = ?1, accepted = 1, code = NULL WHERE id = ?2 AND changes() = 1").bind(at, suggestion), // only if the line above worked
    ]);
    if (!done.at(-2)!.meta.changes) return clash((await newest())?.updated ?? 0);
    checkSaved(db, id, files!);
    res.json({ updated: at });
  });

  return router;
}
