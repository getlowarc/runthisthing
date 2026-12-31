import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { renderDoc } from "../src/client/docs.ts";

const guides = "src/client/program/guides/";
// what an example's address will be once it's on the site
const idOf = (type: string, name: string) => createHash("sha256").update(`${type}/${name}`).digest("hex").slice(0, 12);

for (const type of readdirSync("examples")) test(`the ${type} guide links to all of its examples`, () => {
  const text = readFileSync(`${guides}${type}.md`, "utf8"), html = renderDoc(text, "GUIDE.md", ["GUIDE.md"], "/program/x/docs/");
  assert.match(text, /^# .+\r?\n\r?\nVersion \d+\.\d+, updated [A-Z][a-z]+ \d+, 20\d\d\r?\n/);
  const links = new Set([...html.matchAll(/href="https:\/\/runthisthing\.com\/program\/(\w+)"/g)].map(m => m[1]));
  assert.deepEqual([...links].sort(), readdirSync("examples/" + type).map(name => idOf(type, name)).sort());
  const code = /<pre>[^]*?<\/pre>|<code>[^]*?<\/code>/g;
  assert.doesNotMatch(html.replace(code, ""), /\]\[|\[[A-Z]/); // a link to a name that isn't at the bottom shows up as plain text
});
