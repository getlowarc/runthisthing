import assert from "node:assert/strict";
import { test } from "node:test";
import { brief, format } from "../src/client/comments/format.ts";

const is = (text: string, html: string) => assert.equal(format(text).trim(), html);

test("Discord style", () => {
  is("a\n\nb", "<p>a</p>\n<p>b</p>");
  is("a\n\n\n\nb", "<p>a</p>\n<p><br></p>\n<p><br></p>\n<p>b</p>");
  is("a" + "\n".repeat(50) + "b", "<p>a</p>\n" + "<p><br></p>\n".repeat(4) + "<p>b</p>");
  is("**a** *b* ~~c~~ `d`", "<p><strong>a</strong> <em>b</em> <s>c</s> <code>d</code></p>");
  is("_a_ __b__ *_c_* my_var_name _**d**_", "<p><u>a</u> <u>b</u> <em><u>c</u></em> my_var_name <u><strong>d</strong></u></p>");
  is("one\ntwo", "<p>one<br>\ntwo</p>");
  assert.match(format("so ||the **end**|| yes"), /so <span class="spoiler"[^>]*>the <strong>end<\/strong><\/span> yes/);
  assert.match(format("**||a||**"), /<strong><span class="spoiler"[^>]*>a<\/span><\/strong>/);
  assert.match(format("```js\na || b || c\n```"), /a \|\| b \|\| c/);
  assert.match(format("`a || b || c`"), /<code>a \|\| b \|\| c<\/code>/);
  for (const plain of ["a || b", "||||", "#1", "a@b", "email me@site"]) is(plain, `<p>${plain}</p>`);
  is("# Big", "<h3>Big</h3>");
  assert.match(format("| a |\n| --- |\n| b |"), /<table>/);
  assert.match(format("hi @mossy!"), /hi <a class="name" href="\/profile\/mossy">@mossy<\/a>!/);
  for (const after of ["_", "-", "_-"]) assert.match(format("@mossy" + after), new RegExp(`href="/profile/mossy">@mossy</a>${after}`)); // names can't end with those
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

test("notifications fit on one line", () => {
  const all: [string, string][] = [["**a** _b_ ~~c~~ `d`\ne", "<strong>a</strong> <u>b</u> <s>c</s> <code>d</code> e"], ["# Big\n\n- one\n- *two*", "Big one <em>two</em>"], ["hi @mossy https://a.com", "hi @mossy https://a.com"],
    ["||the end||", '<span class="spoiler">the end</span>'], ["```js\nlet a = 1 < 2;\n```", "<code>let a = 1 &lt; 2;</code>"], ["<b>x</b> \\*y*", "&lt;b&gt;x&lt;/b&gt; *y*"]];
  for (const [text, html] of all) assert.equal(brief(text), html);
});
