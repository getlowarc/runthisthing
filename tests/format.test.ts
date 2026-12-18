import assert from "node:assert/strict";
import { test } from "node:test";
import { format } from "../src/client/comments/format.ts";

const is = (text: string, html: string) => assert.equal(format(text).trim(), html);

test("Discord style", () => {
  is("**a** *b* ~~c~~ `d`", "<p><strong>a</strong> <em>b</em> <s>c</s> <code>d</code></p>");
  is("one\ntwo", "<p>one<br>\ntwo</p>");
  assert.match(format("so ||the **end**|| yes"), /so <span class="spoiler"[^>]*>the <strong>end<\/strong><\/span> yes/);
  assert.match(format("**||a||**"), /<strong><span class="spoiler"[^>]*>a<\/span><\/strong>/);
  assert.match(format("```js\na || b || c\n```"), /a \|\| b \|\| c/);
  assert.match(format("`a || b || c`"), /<code>a \|\| b \|\| c<\/code>/);
  for (const plain of ["a || b", "||||", "#1", "a@b", "email me@site"]) is(plain, `<p>${plain}</p>`);
  is("# Big", "<h3>Big</h3>");
  assert.match(format("| a |\n| --- |\n| b |"), /<table>/);
  assert.match(format("hi @mossy!"), /hi <a class="name" href="\/profile\/mossy">@mossy<\/a>!/);
});

test("links show where they really go, and file names aren't links", () => {
  assert.match(format("https://a.com"), /<a href="https:\/\/a.com" rel="nofollow ugc noopener" target="_blank">/);
  for (const text of ["[free stuff](https://a.com)", "![x](https://a.com/b.png)"]) assert.doesNotMatch(format(text), /<img|>free stuff</);
  is("game.py", "<p>game.py</p>");
});

test("nothing people write can run", () => {
  for (const bad of ["<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "javascript:alert(1)", "<javascript:alert(1)>", "||<b onclick=x>||", '@a"onclick=x', '```"><script>\nx\n```']) {
    assert.doesNotMatch(format(bad), /<script|<img|<b |href="javascript|<[^>]*" on\w+=/i, bad);
  }
});

test("long nasty input stays fast", () => {
  const start = performance.now();
  for (const s of ["||", "@a", "**", "||a", "[", "`", "~~a||"]) format(s.repeat(1000));
  assert.ok(performance.now() - start < 1000);
});
