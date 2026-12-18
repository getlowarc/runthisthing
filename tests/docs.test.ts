import assert from "node:assert/strict";
import { test } from "node:test";
import { listDocs, renderDoc } from "../src/client/docs.ts";

const docs = ["README.md", "guides/setup.md", "guides/my level.md", "a#b.md"];
const render = (text: string, path = "README.md") => renderDoc(text, path, docs, "/program/x/docs/");

test("README first, then top level, then folders", () => {
  assert.deepEqual(
    listDocs(["b/README.md", "b/a.md", "index.html", "zebra.md", "level10.md", "level2.MD", "CHANGELOG.md", "readme.md"]),
    ["readme.md", "CHANGELOG.md", "level2.MD", "level10.md", "zebra.md", "b/README.md", "b/a.md"],
  );
});

test("nothing people write can run", () => {
  for (const bad of ["<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "[a](javascript:alert(1))", "[a](JaVaScRiPt:alert(1))", "[a](data:text/html,x)", '![x" onerror="alert(1)](http://a.b/c.png)', '[a](http://x.y "\\" onclick=\\"z")', "```\"><script>\nx\n```"]) {
    const html = render(bad);
    assert.doesNotMatch(html, /<script|<img|href="(javascript|data):|<[^>]*" on\w+=/i, bad);
  }
});

test("links", () => {
  assert.match(render("[a](guides/setup.md)"), /href="\/program\/x\/docs\/guides\/setup.md"/);
  assert.match(render("[a](../README.md)", "guides/setup.md"), /href="\/program\/x\/docs\/README.md"/);
  assert.match(render("[a](<my level.md>)", "guides/setup.md"), /href="\/program\/x\/docs\/guides\/my%20level.md"/);
  assert.match(render("[a](a%23b.md)"), /href="\/program\/x\/docs\/a%23b.md"/);
  for (const gone of ["gone.md", "//", "//[", "#top"]) assert.match(render(`[a](${gone})`), /<a>a|\[a\]/, gone);
  assert.match(render("[a](//evil.com/README.md)"), /^((?!evil).)*$/s);
  assert.match(render("https://a.com"), /rel="nofollow ugc noopener"/);
});

test("headings go down one", () => assert.match(render("# Hi"), /<h2>Hi<\/h2>/));
