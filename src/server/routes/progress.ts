// Which lessons you finished. Quizzes and tests save theirs in quizzes.ts
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request } from "express";

export function progress(db: D1Database, userId: (req: Request) => Promise<string | undefined>) {
  const router = Router();

  router.get("/progress", async (req, res) => {
    const { results } = await db.prepare("SELECT course, lesson, score FROM progress WHERE person = ?").bind(await userId(req) ?? "").all();
    res.json(results);
  });

  // ponytail: it doesn't check that the lesson is real, since only you see yours. The 5000 keeps anyone from filling this up
  router.put("/progress/:course/:lesson", async (req, res) => {
    const { course, lesson } = req.params, person = await userId(req);
    if (!person) return void res.status(401).json({ error: "Sign in to save your progress." });
    if (![course, lesson].every(id => /^[a-z0-9-]{1,60}$/.test(id))) return void res.status(400).json({ error: "That request doesn't look right." });
    if (!await db.prepare("SELECT 1 FROM people WHERE id = ?").bind(person).first()) return void res.status(403).json({ error: "Pick a username first." });
    await db.prepare("INSERT INTO progress (person, course, lesson) SELECT ?1, ?2, ?3 WHERE (SELECT count(*) FROM progress WHERE person = ?1) < 5000 ON CONFLICT DO NOTHING").bind(person, course, lesson).run();
    res.json({});
  });
  router.delete("/progress/:course/:lesson", async (req, res) => {
    await db.prepare("DELETE FROM progress WHERE person = ? AND course = ? AND lesson = ?").bind(await userId(req) ?? "", req.params.course, req.params.lesson).run();
    res.json({});
  });

  return router;
}
