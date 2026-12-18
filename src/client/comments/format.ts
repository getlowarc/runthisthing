// Turns a comment into safe HTML. Markdown, plus ||spoilers|| and @names like Discord
import MarkdownIt from "markdown-it";
import { profileOf } from "../people/bond.ts";

// html stays off, so any tags people type show up as text. No pictures, and no [links](that hide) where they go
const md = new MarkdownIt({ breaks: true, linkify: true });
md.disable(["image", "link", "reference", "lheading", "hr", "code"]);
md.linkify.set({ fuzzyLink: false, fuzzyEmail: false }); // or file names like game.py turn into links

// the screen already uses h1 and h2
md.core.ruler.push("smaller headings", state => {
  for (const t of state.tokens) if (t.type.startsWith("heading")) t.tag = `h${Math.min(6, +t.tag[1]! + 2)}`;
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
  const name = /^@([a-z0-9][a-z0-9_-]{1,29})/i.exec(state.src.slice(state.pos, state.pos + 31))?.[1];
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

export const format = (text: string) => md.render(text);
