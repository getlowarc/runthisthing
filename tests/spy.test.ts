import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { addressOf, nameRule } from "../src/address.ts";

test("programs only load from the listed sites, however they're opened", () => {
  const rules = /Content-Security-Policy: (.+)/.exec(readFileSync("sandbox/_headers", "utf8"))![1]!;
  assert.ok(readFileSync("sandbox/sw.js", "utf8").includes(JSON.stringify(rules)));
  assert.doesNotMatch(rules, /\*|https?:(?!\/\/)/); // no wildcards, no "any https site"
  assert.ok(rules.length < 1900); // Cloudflare stops at 2,000
});

test("every name and program gets a working address", () => {
  assert.equal(addressOf("Example Program!", "ABC123"), "https://abc123.runthisthing.dev/example-program/");
  assert.equal(addressOf("???"), "https://x.runthisthing.dev/program/");
  for (const good of ["ab", "a_b-c", "orbitkid"]) assert.ok(nameRule.test(good) && new URL(addressOf("日本 2", good)));
  for (const bad of ["a", "ab-", "ab_", "-ab", "xn--a", "www", "a.b", "a".repeat(31)]) assert.ok(!nameRule.test(bad), bad);
});

test("spy still works on one line", () => {
  const spy = /const spy = (\(\) => \{[^]+?\r?\n\});/.exec(readFileSync("sandbox/spy.js", "utf8"))![1]!;
  assert.doesNotThrow(() => new Function(`(${spy.replace(/\r?\n\s*/g, " ")})`)); // a // comment would hide the rest
});
