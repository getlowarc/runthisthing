// Puts quizzes and tests in the database: npm run quizzes -- folder [--remote]. courses/README.md says how to write them
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { wrongWith } from "../src/quizzes.ts";

const [from, ...more] = process.argv.slice(2), live = more.includes("--remote");
const stop = (why: string): never => { console.error(why); process.exit(1); };
const read = (file: string) => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return stop(`${file} isn't there, or isn't JSON`); } };
const text = (s: string) => `'${s.replaceAll("'", "''")}'`;
if (!from || !existsSync(from)) stop("Which folder are the quizzes in?");

let sql = "", n = 0;
for (const { name: course } of readdirSync(from!, { withFileTypes: true }).filter(f => f.isDirectory() && !f.name.startsWith("."))) {
  const at = ["courses", ...live ? [] : ["tests/courses"]].map(folder => `${folder}/${course}/course.json`).find(f => existsSync(f)) ?? stop(`There's no course called ${course}`);
  const lessons = read(at).units.flatMap((u: any) => u.lessons).filter((l: any) => l.quiz || l.test), files = readdirSync(join(from!, course)).filter(f => f.endsWith(".json") && f !== "course.json");
  for (const f of files) if (!lessons.some((l: any) => l.id + ".json" === f)) stop(`${course}/${f} isn't a quiz or test in ${at}`);
  sql += `DELETE FROM quizzes WHERE course = ${text(course)};\n`;
  for (const { id, test } of lessons) {
    const questions = read(join(from!, course, id + ".json")), wrong = wrongWith(questions);
    if (wrong) stop(`${course}/${id}.json: ${wrong}`);
    sql += `INSERT INTO quizzes VALUES (${text(course)}, ${text(id)}, ${test ? 1 : 0}, ${text(JSON.stringify(questions))});\n`;
    n++;
  }
}
if (!sql) stop("There are no quizzes in there.");
const folder = mkdtempSync(join(tmpdir(), "quizzes-")), file = join(folder, "quizzes.sql");
writeFileSync(file, sql);
const { status } = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", ...live ? [] : ["--local"], ...more, "--file", file], { stdio: ["inherit", "ignore", "inherit"] });
rmSync(folder, { recursive: true });
if (status) stop("That didn't work.");
console.log(`${n} loaded.`);
