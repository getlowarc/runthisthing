import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const under = (folder: string) => readdirSync(folder, { recursive: true, encoding: "utf8" }).map(f => folder + "/" + f.replaceAll("\\", "/")).filter(f => /\.(tsx?|html)$/.test(f)).map(f => [f, readFileSync(f, "utf8")] as const);

test("popups, menus and toasts are only made in one place", () => {
  const all = [...under("src/client"), ...under("pages")], made = (what: RegExp) => all.filter(([, text]) => what.test(text)).map(([f]) => f);
  assert.deepEqual(made(/createElement\("dialog"\)|<dialog(?! class="sidebar")/), ["src/client/popup.ts"]);
  assert.deepEqual(made(/class(Name)?( = |=)"menu\b|popover = "auto"|role="menu"/), ["src/client/menu.ts"]);
  assert.deepEqual(made(/"toast\b|class="notice/), ["src/client/tell.ts"]);
});

test("forms and loading buttons are only made in one place", () => {
  const made = (what: RegExp) => under("src/client").filter(([, text]) => what.test(text)).map(([f]) => f.slice(11)).sort();
  // Run and Save load for longer than one request. The runner's form is what you type for a program
  assert.deepEqual(made(/"[^"]*is-loading/), ["editor/saving.tsx", "runner.ts", "send.ts"]);
  assert.deepEqual(made(/onsubmit =|onSubmit=/), ["comments/CommentBox.tsx", "runner.ts", "send.ts"]);
});

test("every program type has its own color", () => {
  const css = readFileSync("src/client/ui.css", "utf8"), page = readFileSync("src/client/page.ts", "utf8");
  const types = [...page.match(/typeNames = \{(.*?)\}/)![1]!.matchAll(/(\w+):/g)].map(([, type]) => type!), typeIcon = new Function("type", "return " + page.match(/typeIcon = .*? => (.*);/)![1]);
  const hues = types.map(type => css.match(`\\[data-look="${typeIcon(type)}"\\] \\{ --hue: (\\d+)`)?.[1]);
  assert.ok(hues.every(Boolean), types.filter((_, i) => !hues[i]).join());
  assert.equal(new Set(hues).size, types.length);
  // and nothing that can be blank goes without one
  for (const [f, text] of under("src/client")) for (const line of text.split("\n")) if (/["`][^"`]*card-empty/.test(line)) assert.match(line, /data-look=/, f);
  for (const look of ["team", "school"]) assert.match(css, new RegExp(`\\[data-look="${look}"\\] \\{ --hue: \\d+`));
});

test("the small pieces are only made in one place", () => {
  const all = [...under("src/client"), ...under("pages")], made = (what: RegExp) => all.filter(([, text]) => what.test(text)).map(([f]) => f);
  assert.deepEqual(made(/"avatar\b/), ["src/client/page.ts"]);
  assert.deepEqual(made(/card-dots|pick-dot/), ["src/client/cards.ts"]);
  assert.deepEqual(made(/is-selected/), []); // aria-pressed and aria-current do it
  assert.deepEqual(made(/"tabs" role="group"|className: "tabs"/).sort(), ["src/client/Card.tsx", "src/client/page.ts"]);
  // "No posts yet." always looks the same
  for (const [f, text] of all) for (const line of text.split("\n")) if (/[">]No [^"<]* yet\./.test(line)) assert.match(line, /none/, f);
  // a box only gets its own style where it isn't a normal one: search's icon, comments, the console, file names and the tip
  const boxes = readFileSync("src/client/ui.css", "utf8").split("\n").filter(l => /(input|textarea|select)\b[^{]*\{.*(border|height|background|font):/.test(l) && !/^(:where|\.(box-input|comment-box|post-form|console-ask|preset-sides|account \.account-check))/.test(l));
  assert.deepEqual(boxes, []);
});

test("everything in UI.md's table is real", () => {
  const rows = [...readFileSync("UI.md", "utf8").matchAll(/^\| [^|]+ \| (`.+`) \| `(.+)` \|$/gm)];
  assert.ok(rows.length > 15);
  for (const [, names, file] of rows) for (const [, name] of names!.matchAll(/`(\w+)`/g)) assert.match(readFileSync(file!, "utf8"), new RegExp(`export (const|(async )?function) ${name}\\b|export const \\{[^}]*\\b${name}\\b`), `${name} isn't in ${file}`);
});

test("every style is in one spot, and used", () => {
  const files = ["src/client", "pages", "tests"].flatMap(under), css = ["src/client/ui.css", "src/client/editor/editor.css"].map(f => [f, readFileSync(f, "utf8")] as const);
  const code = files.map(([, text]) => text).join("\n"), wrong: string[] = [];
  for (const [f, text] of css) {
    const at: string[] = [], seen = new Set<string>();
    for (const [, before = "", mark] of text.replace(/\/\*[^]*?\*\//g, "").matchAll(/([^{};]*)([{};])/g)) {
      if (mark === "}") at.pop();
      if (mark !== "{") continue;
      const name = before.trim().replace(/\s+/g, " "), key = [...at, name].join(" ");
      if (!name.startsWith("@") && !/keyframes/.test(key)) {
        if (seen.has(key)) wrong.push(`${f} has ${key} twice`);
        seen.add(key);
        // these get put together in code, or come from the editor and Blockly
        for (const [, word] of name.matchAll(/\.([a-z][\w-]*)/g)) if (!/^(cm|tok|kind|nick|toast|is|icon|bar)-/.test(word!) && !new RegExp(`(?<![\\w-])${word}(?![\\w-])`).test(code)) wrong.push(`nothing uses .${word}`);
      }
      at.push(name);
    }
  }
  assert.deepEqual(wrong, []);
});
