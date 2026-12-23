import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { wrongWith } from "../src/quizzes.ts";

for (const folder of ["courses", "tests/courses"]) for (const { name } of readdirSync(folder, { withFileTypes: true }).filter(f => f.isDirectory())) test(`${folder}/${name} has everything it needs`, () => {
  const at = `${folder}/${name}/`, course = JSON.parse(readFileSync(at + "course.json", "utf8")), lessons = course.units.flatMap((u: any) => u.lessons), ids = lessons.map((l: any) => l.id);
  assert.ok(course.name && Number.isFinite(course.order) && ids.length, "needs a name, order and lessons");
  for (const u of course.units) assert.ok(u.name && u.lessons.length, "every unit needs a name and lessons");
  for (const id of [name, ...ids]) assert.match(id, /^[a-z0-9-]+$/);
  assert.equal(new Set(ids).size, ids.length, "two lessons have the same id");
  if (course.picture) assert.ok(existsSync(at + course.picture), course.picture + " is missing");
  for (const { id, name, video, quiz, test } of lessons) {
    assert.ok(name, id + " needs a name");
    if (video) assert.match(video, /^[\w-]{11}$/, id + " needs just the end of the YouTube link");
    const text = existsSync(`${at}${id}.md`) ? readFileSync(`${at}${id}.md`, "utf8") : "";
    assert.ok([video, quiz, test].filter(Boolean).length < 2, id + " can only be one kind");
    assert.ok(video || quiz || test || text.trim(), id + ".md is missing");
    if (folder === "courses") assert.ok(!existsSync(`${at}${id}.json`), id + ".json has the answers in it, so it can't go here");
    else if (quiz || test) assert.equal(wrongWith(JSON.parse(readFileSync(`${at}${id}.json`, "utf8"))), undefined);
    for (const [, file] of text.matchAll(/\]\((?!https?:|\/|#)([^)\s]+)/g)) assert.ok(file!.endsWith(".md") ? ids.includes(file!.slice(0, -3)) : existsSync(at + file), `${id}.md uses ${file}, which isn't there`);
  }
});
