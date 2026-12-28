import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { clean, isBad } from "../src/server/words.ts";

/** The examples are scrambled too, so nobody has to read them */
const read = (text: string): any => JSON.parse(Buffer.from(text, "base64").toString());

test("the word filter catches bad words in any font", () => {
  for (const bad of read("WyJzaGl0IiwgIlNISVQiLCAic2gxdCIsICIkaGl0IiwgInMuaC5pLnQiLCAicyBoIGkgdCIsICJzX2hfaV90IiwgInNoaWlpaXQiLCAiXHVkODM1XHVkY2ZjXHVkODM1XHVkY2YxXHVkODM1XHVkY2YyXHVkODM1XHVkY2ZkIiwgIlx1ZDgzNVx1ZGQ2NFx1ZDgzNVx1ZGQ1OVx1ZDgzNVx1ZGQ1YVx1ZDgzNVx1ZGQ2NSIsICJcdWZmNTNcdWZmNDhcdWZmNDlcdWZmNTQiLCAiXHUyNGUyXHUyNGQ3XHUyNGQ4XHUyNGUzIiwgIlx1ZDgzY1x1ZGQ2Mlx1ZDgzY1x1ZGQ1N1x1ZDgzY1x1ZGQ1OFx1ZDgzY1x1ZGQ2MyIsICJcdWQ4M2NcdWRkODJcdWQ4M2NcdWRkNzdcdWQ4M2NcdWRkNzhcdWQ4M2NcdWRkODMiLCAiXHVkODNjXHVkZGY4XHVkODNjXHVkZGVkXHVkODNjXHVkZGVlXHVkODNjXHVkZGY5IiwgIlx1MDQ1NVx1MDRiYlx1MDQ1Nlx1MDQ0MiIsICJcdWE3MzFcdTAyOWNcdTAyNmFcdTFkMWIiLCAiXHUwMTViaFx1MDBlY1x1MDE2NSIsICJzXHUyMDBiaFx1MjAwYmlcdTIwMGJ0IiwgInNcdTAzMzZoXHUwMzM2aVx1MDMzNnRcdTAzMzYiLCAiYnVsbHNoaXQiLCAic2hpdHR5IiwgImZ1Y2siLCAiZnZjayIsICJmLnUuYy5rIiwgIm1vdGhlcmZ1Y2tlciIsICJ4WGZ1Y2tYeCIsICJhc3Nob2xlIiwgImEkJCIsICJkdW1iYXNzIiwgImE1NWhvbGUiLCAiYml0Y2hlcyIsICJnb2RkYW1uIiwgInAwcm4iLCAibjFnZ2VyIiwgIkZVQ0shISJd")) assert.ok(isBad(bad), btoa(encodeURIComponent(bad)));
  for (const [text, stars] of read("W1sid2VsbCBzaGl0LCB0aGF0J3MgYSBcdWQ4MzVcdWRjZWZcdWQ4MzVcdWRjZmVcdWQ4MzVcdWRjZWNcdWQ4MzVcdWRjZjRcdWQ4MzVcdWRjZjJcdWQ4MzVcdWRjZjdcdWQ4MzVcdWRjZjAgYnVnLiBzIGggaSB0ISIsICJ3ZWxsIFx1MjIxN1x1MjIxN1x1MjIxN1x1MjIxNywgdGhhdCdzIGEgXHUyMjE3XHUyMjE3XHUyMjE3XHUyMjE3XHUyMjE3XHUyMjE3XHUyMjE3IGJ1Zy4gXHUyMjE3IFx1MjIxNyBcdTIyMTcgXHUyMjE3ISJdLCBbInNoaXQiLCAiXHUyMjE3XHUyMjE3XHUyMjE3XHUyMjE3Il0sIFsiQmlnQXNzXzk5IGNvb2xfc2hpdF85OSIsICJCaWdBc3NfOTkgY29vbF9cdTIyMTdcdTIyMTdcdTIyMTdcdTIyMTdfOTkiXV0=")) assert.equal(clean(text), stars);
  assert.ok(isBad(Buffer.from("QmlnQXNz", "base64").toString()));
});

test("and leaves everything else alone", () => {
  for (const fine of read("WyJkYW5nIiwgImRhcm4iLCAiZ29zaC1kYXJuIiwgImNyYXAiLCAiaGVjayIsICJoZWxsIiwgImJ1dHQiLCAicG9vcCIsICJzdWNrcyIsICJvbWciLCAiY2xhc3MiLCAiY2xhc3NpYyIsICJhc3Nlc3MiLCAiYXNzZXRzIiwgIkFzc2Fzc2luIiwgInBhc3MiLCAiYmFzcyIsICJncmFzcyIsICJjb21wYXNzIiwgIlNjdW50aG9ycGUiLCAiY29ja3BpdCIsICJwZWFjb2NrIiwgImNvY2t0YWlsIiwgIkhhbmNvY2siLCAiTW9ieSBEaWNrIiwgIk1vYnktRGljayIsICJEaWNrZW5zIiwgInNoaWl0YWtlIiwgIklzaGl0YSIsICJGdWt1c2hpbWEiLCAiTmlnZXJpYSIsICJOaWdlciIsICJzbmlnZ2VyIiwgInJldGFyZGFudCIsICJhbmFseXNpcyIsICJjYW5hbCIsICJUaXRhbiIsICJ0aXRsZSIsICJyYWNjb29uIiwgIkN1bW1pbmdzIiwgIml0J3MgaGl0IiwgImFzIHNoZSBoaXQiLCAidGhpcyBoaXQiLCAicHVzaCBpdCIsICJhcyBzb29uIGFzIiwgIiNhNTUiLCAiI2ZhOSIsICIjYjAwYjAwIiwgIjB4ZmE5IiwgIjQ1NSIsICI0NTU5IiwgImN1bSArPSB4IiwgInN3YW5rIiwgInBhcnNlIiwgInNwYXJzZSIsICJ2aW5lZ2FyIiwgIlx1MDQxZlx1MDQ0MFx1MDQzOFx1MDQzMlx1MDQzNVx1MDQ0MiwgXHUwNDNhXHUwNDMwXHUwNDNhIFx1MDQzNFx1MDQzNVx1MDQzYlx1MDQzMD8iLCAiXHUwMzlhXHUwM2IxXHUwM2JiXHUwM2I3XHUwM2JjXHUwM2FkXHUwM2MxXHUwM2IxIFx1MDNiYVx1MDNjY1x1MDNjM1x1MDNiY1x1MDNiNSIsICJcdTMwNTNcdTMwOTNcdTMwNmJcdTMwNjFcdTMwNmYiLCAiXHVkODNkXHVkYzY4XHUyMDBkXHVkODNkXHVkYzY5XHUyMDBkXHVkODNkXHVkYzY3IFx1ZDgzY1x1ZGRmYVx1ZDgzY1x1ZGRmOCIsICIiLCAiKioqYm9sZCoqKiJd")) assert.equal(clean(fine), fine);
  // our own guides, lessons and code are thousands of normal words
  for (const folder of ["courses", "src", "pages", "docs"]) {
    let files: string[] = [];
    try { files = readdirSync(folder, { recursive: true }).map(f => `${folder}/${f}`).filter(f => /\.(md|tsx?|html)$/.test(f) && !f.endsWith("words.ts")); } catch { continue; }
    for (const file of files) for (const line of readFileSync(file, "utf8").split("\n")) assert.equal(clean(line), line, file);
  }
  const start = performance.now();
  for (const slow of ["a".repeat(2000), "s".repeat(2000), "il1!|".repeat(400), "f u c ".repeat(333), "a s ".repeat(500), "🅢".repeat(1000)]) clean(slow);
  assert.ok(performance.now() - start < 1000);
});
