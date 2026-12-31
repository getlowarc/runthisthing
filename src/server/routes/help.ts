// Help Requests: every comment that asks for help, on programs and lessons
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request } from "express";
import { effectOf } from "../things.ts";
import { img, type } from "./programs.ts";

const perPage = 20;
/** SQL for whether c has an answer that's still there */
const solved = "EXISTS (SELECT 1 FROM comments a WHERE a.id = c.answer AND a.deleted = 0)";

export function help(db: D1Database, userId: (req: Request) => Promise<string | undefined>) {
  const router = Router();

  // ones nobody else replied to come first. courses are the ones about that type, since only the pages know
  router.get("/help-requests", async (req, res) => {
    const done = req.query.solved === "1", page = Math.min(Math.max(Math.trunc(Number(req.query.page)) || 0, 0), 1000);
    const words = (x: unknown) => typeof x === "string" ? x.slice(0, 500) : "";
    const { results } = await db.prepare(`
      SELECT c.id, c.text, c.created, c.program, c.lesson, o.name AS by, o.nick AS byNick, ${effectOf("o")} AS byEffect, (SELECT ${img} FROM programs p WHERE p.id = o.picture) AS img,
        p.name AS programName, ${img.replace(" AS img", " AS programImg")}, ${type},
        (SELECT count(*) FROM comments r WHERE r.parent = c.id AND r.deleted = 0) AS replies
      FROM comments c JOIN people o ON o.id = c.author LEFT JOIN programs p ON p.id = c.program
      WHERE c.help = 1 AND c.deleted = 0 AND (p.private = 0 OR c.lesson IS NOT NULL) AND ${solved} = ?1
        AND (?2 = '' OR iif(c.lesson IS NULL, coalesce(${type.replace(" AS type", "")}, 'webpage') = ?2, substr(c.lesson, 1, instr(c.lesson, '.') - 1) IN (SELECT value FROM json_each(?3))))
        AND NOT EXISTS (SELECT 1 FROM blocks WHERE person = ?4 AND blocked = c.author)
        AND NOT EXISTS (SELECT 1 FROM reports WHERE kind = 'comment' AND target = CAST(c.id AS TEXT) AND person = ?4 AND closed IS NULL)
      ORDER BY ${done ? "c.answered DESC" : "EXISTS (SELECT 1 FROM comments r WHERE r.parent = c.id AND r.deleted = 0 AND r.author <> c.author), c.created DESC"}, c.id LIMIT ?5 OFFSET ?6`)
      .bind(+done, words(req.query.type), JSON.stringify(words(req.query.courses).split(",")), await userId(req) ?? "", perPage + 1, page * perPage).all();
    res.json({ requests: results.slice(0, perPage), more: results.length > perPage });
  });

  return router;
}
