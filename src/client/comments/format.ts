// Turns a comment into safe HTML. Markdown, plus ||spoilers|| and @names like Discord
import MarkdownIt from "markdown-it";
import { profileOf } from "../../address.ts";

// html stays off, so any tags people type show up as text. No pictures, and no [links](that hide) where they go
const md = new MarkdownIt({ breaks: true, linkify: true });
md.disable(["image", "link", "reference", "lheading", "hr", "code"]);
md.linkify.set({ fuzzyLink: false, fuzzyEmail: false }); // or file names like game.py turn into links

// the screen already uses h1 and h2
md.core.ruler.push("smaller headings", state => {
  for (const t of state.tokens) if (t.type.startsWith("heading")) t.tag = `h${Math.min(6, +t.tag[1]! + 2)}`;
});

// Markdown drops extra blank lines. Here they stay, up to 5 in a row
md.core.ruler.after("block", "gaps", state => {
  const lines = state.src.split("\n");
  state.tokens = state.tokens.flatMap((t, i) => {
    let blank = 0;
    if (i && !t.level && t.map && t.nesting >= 0) while (lines[t.map[0] - blank - 1]?.trim() === "") blank++;
    return [...Array.from({ length: Math.min(blank, 5) - 1 }, () => Object.assign(new state.Token("html_block", "", 0), { content: "<p><br></p>\n" })), t];
  });
});

// markdown-it skips over | by default, so spoilers would never be seen
const stop = /[\n$%&*+\-:<=>@[\\\]^_`{}~|!]/g;
md.inline.ruler.at("text", (state, silent) => {
  stop.lastIndex = state.pos;
  const end = Math.min(stop.exec(state.src)?.index ?? state.posMax, state.posMax);
  if (end === state.pos) return false;
  if (!silent) state.pending += state.src.slice(state.pos, end);
  state.pos = end;
  return true;
});

md.inline.ruler.before("emphasis", "spoiler", (state, silent) => {
  const start = state.pos + 2;
  if (!state.src.startsWith("||", state.pos)) return false;
  const end = state.src.indexOf("||", start);
  if (end <= start || end >= state.posMax) return false;
  if (!silent) {
    const max = state.posMax;
    state.push("spoiler_open", "span", 1).attrs = [["class", "spoiler"], ["role", "button"], ["tabindex", "0"], ["aria-label", "Spoiler, press to show"]];
    state.pos = start;
    state.posMax = end;
    state.md.inline.tokenize(state);
    state.push("spoiler_close", "span", -1);
    state.posMax = max;
  }
  state.pos = end + 2;
  return true;
});

md.inline.ruler.before("emphasis", "name", (state, silent) => {
  const name = /^@([a-z0-9][a-z0-9_-]{0,28}[a-z0-9])/i.exec(state.src.slice(state.pos, state.pos + 31))?.[1];
  if (!name || /\w/.test(state.src[state.pos - 1] ?? "")) return false;
  if (!silent) {
    state.push("name_open", "a", 1).attrs = [["class", "name"], ["href", profileOf(name)]];
    state.push("text", "", 0).content = "@" + name;
    state.push("name_close", "a", -1);
  }
  state.pos += name.length + 1;
  return true;
});

md.renderer.rules.link_open = (tokens, i, options, _env, self) => {
  tokens[i]!.attrSet("rel", "nofollow ugc noopener");
  tokens[i]!.attrSet("target", "_blank");
  return self.renderToken(tokens, i, options);
};

// _underline_. Regular markdown makes that italic, and __this__ bold
for (const way of ["em", "strong"]) for (const [when, slash] of [["open", ""], ["close", "/"]]) md.renderer.rules[`${way}_${when}`] = (tokens, i) => `<${slash}${tokens[i]!.markup[0] === "_" ? "u" : way}>`;

const esc = md.utils.escapeHtml;
/** All on one line, for notifications. They're links already, so nothing in it can be pressed */
export const brief = (text: string) => md.parse(text, {}).map(t => t.type === "fence" ? `<code>${esc(t.content.trim())}</code>` : (t.children ?? []).map((c, i, all) =>
  c.type === "text" ? esc(c.content) : c.type === "code_inline" ? `<code>${esc(c.content)}</code>` : c.type.endsWith("break") ? " " : c.type === "spoiler_open" ? `<span class="spoiler">` : c.type === "spoiler_close" ? "</span>"
    : /^(strong|em|s)_/.test(c.type) ? md.renderer.rules[c.type]?.(all, i, md.options, {}, md.renderer) ?? `<${c.nesting < 0 ? "/" : ""}${c.tag}>` : "").join("")).filter(Boolean).join(" ");
export const format = (text: string) => md.render(text);
/** The usernames that turn into links */
export const namesIn = (text: string) => [...new Set(md.parse(text, {}).flatMap(t => t.children ?? []).flatMap((c, i, all) => c.type === "name_open" ? [all[i + 1]!.content.slice(1).toLowerCase()] : []))];
