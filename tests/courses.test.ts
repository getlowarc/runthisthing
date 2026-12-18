import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";

for (const folder of ["courses", "tests/courses"]) for (const { name } of readdirSync(folder, { withFileTypes: true }).filter(f => f.isDirectory())) test(`${folder}/${name} has everything it needs`, () => {
  const at = `${folder}/${name}/`, course = JSON.parse(readFileSync(at + "course.json", "utf8")), ids = course.lessons.map((l: any) => l.id);
  assert.ok(course.name && Number.isFinite(course.order) && ids.length, "needs a name, order and lessons");
  for (const id of [name, ...ids]) assert.match(id, /^[a-z0-9-]+$/);
  assert.equal(new Set(ids).size, ids.length, "two lessons have the same id");
  if (course.picture) assert.ok(existsSync(at + course.picture), course.picture + " is missing");
  for (const { id, name, video } of course.lessons) {
    assert.ok(name, id + " needs a name");
    if (video) assert.match(video, /^[\w-]{11}$/, id + " needs just the end of the YouTube link");
    const text = existsSync(`${at}${id}.md`) ? readFileSync(`${at}${id}.md`, "utf8") : "";
    assert.ok(video || text.trim(), id + ".md is missing");
    for (const [, file] of text.matchAll(/\]\((?!https?:|\/|#)([^)\s]+)/g)) assert.ok(file!.endsWith(".md") ? ids.includes(file!.slice(0, -3)) : existsSync(at + file), `${id}.md uses ${file}, which isn't there`);
  }
});
