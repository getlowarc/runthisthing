// The dev page: things even moderators don't get to see
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request } from "express";
import { promoError } from "../../promos.ts";
import { newInvite, usedBy } from "../invites.ts";
import { devProblem } from "../things.ts";

export function dev(db: D1Database, userId: (req: Request) => Promise<string | undefined>) {
  const router = Router();

  // for everyone else it looks like it doesn't exist
  router.use("/dev", async (req, res, next) => {
    const no = await devProblem(db, await userId(req));
    if (!no) return next();
    if (no === "none") return void res.status(404).json({ error: "Nothing here." });
    res.status(403).json({ error: no });
  });

  router.get("/dev/sign-ups", async (_req, res) => {
    res.json(await db.prepare("SELECT sign_ups AS at FROM site").first());
  });

  router.put("/dev/sign-ups", async (req, res) => {
    const { open } = req.body ?? {};
    if (typeof open !== "boolean") return void res.status(400).json({ error: "That request doesn't look right." });
    await db.prepare("UPDATE site SET sign_ups = ?").bind(open ? Date.now() : null).run();
    res.json({});
  });

  router.get("/dev/promos", async (_req, res) => {
    res.json((await db.prepare("SELECT p.*, (SELECT count(*) FROM promo_uses WHERE code = p.code) AS used FROM promos p ORDER BY created DESC").all()).results);
  });

  router.post("/dev/promos", async (req, res) => {
    const { code, percent, months = null, ends = null, uses = null, every = null, fresh = false, note = "" } = req.body ?? {}, now = Date.now();
    if (typeof code !== "string" || !/^\S{20,200}$/.test(code)) return void res.status(400).json({ error: "Codes are 20 to 200 letters, numbers and symbols, without spaces." }); // too long to guess
    const error = promoError({ percent, months, every });
    if (error) return void res.status(400).json({ error });
    if (ends !== null && !(Number.isInteger(ends) && ends > now && ends < 8.64e15)) return void res.status(400).json({ error: "That date already went by." });
    if (uses !== null && !(Number.isInteger(uses) && uses >= 1 && uses <= 1e6)) return void res.status(400).json({ error: "Most uses is 1 to 1,000,000." });
    if (typeof fresh !== "boolean" || typeof note !== "string" || note.length > 300) return void res.status(400).json({ error: "Notes are up to 300 letters." });
    const { meta } = await db.prepare("INSERT OR IGNORE INTO promos (code, created, percent, months, ends, uses, every, fresh, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(code, now, percent, months, ends, uses, percent === 100 ? null : every, +fresh, note.trim()).run();
    if (!meta.changes) return void res.status(409).json({ error: "That code is already up." });
    res.json({});
  });

  // the code isn't in the address, so it doesn't end up in logs
  router.delete("/dev/promos", async (req, res) => {
    await db.prepare("DELETE FROM promos WHERE code = ?").bind(String(req.body?.code)).run();
    res.json({});
  });

  router.get("/dev/invites", async (_req, res) => {
    res.json((await db.prepare(`SELECT i.*, ${usedBy} AS used FROM invite_codes i ORDER BY created DESC, code`).all()).results);
  });

  router.post("/dev/invites", async (req, res) => {
    const { codes = 1, uses = 1 } = req.body ?? {}, whole = (n: unknown, most: number) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= most;
    if (!whole(codes, 50) || !whole(uses, 1000)) return void res.status(400).json({ error: "You can make 1 to 50 codes, with 1 to 1,000 uses each." });
    await db.prepare("INSERT INTO invite_codes (code, created, uses) SELECT value, ?2, ?3 FROM json_each(?1)").bind(JSON.stringify(Array.from({ length: codes }, newInvite)), Date.now(), uses).run();
    res.json({});
  });

  router.delete("/dev/invites", async (req, res) => {
    await db.prepare("DELETE FROM invite_codes WHERE code = ?").bind(String(req.body?.code)).run();
    res.json({});
  });

  return router;
}
