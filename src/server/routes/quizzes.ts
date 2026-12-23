// Quizzes and tests. The answers stay here until you've picked yours
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request, type Response } from "express";
import type { Question } from "../../quizzes.ts";

export function quizzes(db: D1Database, userId: (req: Request) => Promise<string | undefined>) {
  const router = Router();
  const find = async (req: Request, res: Response) => {
    const found = await db.prepare("SELECT test, questions FROM quizzes WHERE course = ? AND lesson = ?").bind(req.params.course, req.params.lesson).first<{ test: number; questions: string }>();
    if (!found) return void res.status(404).json({ error: "There aren't any questions here yet." });
    return { test: found.test, questions: JSON.parse(found.questions) as Question[] };
  };
  const wrong = (res: Response) => void res.status(400).json({ error: "That request doesn't look right." });

  router.get("/quizzes/:course/:lesson", async (req, res) => {
    const quiz = await find(req, res);
    if (quiz) res.json(quiz.questions.map(({ ask, choices }) => ({ ask, choices })));
  });

  // one answer at a time, only for quizzes
  router.post("/quizzes/:course/:lesson/check", async (req, res) => {
    const quiz = await find(req, res);
    if (!quiz) return;
    const i = req.body?.question, q = Number.isInteger(i) ? quiz.questions[i] : undefined;
    if (quiz.test || !q || !q.choices.includes(req.body.choice)) return wrong(res);
    res.json({ right: q.right, why: q.why });
  });

  // all of them, which saves your score if you're signed in. Tests only say how many you got
  router.post("/quizzes/:course/:lesson", async (req, res) => {
    const quiz = await find(req, res), picked = req.body?.choices;
    if (!quiz) return;
    const { questions } = quiz, { course, lesson } = req.params, person = await userId(req);
    if (!Array.isArray(picked) || picked.length !== questions.length || questions.some((q, i) => !q.choices.includes(picked[i]))) return wrong(res);
    const right = questions.filter((q, i) => q.right === picked[i]).length, score = Math.floor(right / questions.length * 100);
    const saved = person && await db.prepare(`INSERT INTO progress (person, course, lesson, score) SELECT id, ?2, ?3, ?4 FROM people WHERE id = ?1 AND ((SELECT count(*) FROM progress WHERE person = ?1) < 5000 OR EXISTS (SELECT 1 FROM progress WHERE person = ?1 AND course = ?2 AND lesson = ?3))
      ON CONFLICT DO UPDATE SET score = max(coalesce(score, 0), excluded.score) RETURNING score`).bind(person, course, lesson, score).first<{ score: number }>();
    res.json({ right, of: questions.length, score, best: saved ? saved.score : undefined });
  });

  return router;
}
