// The Docs screen: every .md file in a program, as safe HTML
import MarkdownIt from "markdown-it";
import { listParts } from "./parts.ts";
import { onLeave, untilLeave } from "./visit.ts";

// these come first and have their own icons, so phones can show only the icon
const known: Record<string, string> = { "readme.md": "info-circle", "contributing.md": "heart-handshake", "changelog.md": "history", "license.md": "scale" };
const first = Object.keys(known);
const split = (path: string) => [path.slice(0, path.lastIndexOf("/") + 1), path.slice(path.lastIndexOf("/") + 1)] as const;
const address = (path: string) => path.split("/").map(encodeURIComponent).join("/");
const rank = (name: string) => (first.indexOf(name.toLowerCase()) + 1) || 99;

export const listDocs = (paths: Iterable<string>) => [...paths].filter(p => /\.md$/i.test(p)).sort((a, b) => {
  const [folderA, nameA] = split(a), [folderB, nameB] = split(b);
  return folderA.localeCompare(folderB) || rank(nameA) - rank(nameB) || nameA.localeCompare(nameB, undefined, { numeric: true });
});

// html stays off, so any tags people type show up as text. That's what makes this safe
const md = new MarkdownIt({ linkify: true });

// the same as GitHub, so links in a README work in both. doc- keeps them from being the same as something else on the page
const headId = (text: string) => "doc-" + text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]+/gu, "").replace(/\s/g, "-");

md.core.ruler.push("headings", ({ tokens, env }) => {
  tokens.forEach((t, i) => {
    if (!t.type.startsWith("heading")) return;
    t.tag = `h${Math.min(6, +t.tag[1]! + 1)}`;
    const heads = env?.heads as Set<string> | undefined;
    if (!heads || t.type !== "heading_open") return;
    const id = headId((tokens[i + 1]!.children ?? []).filter(c => /^(text|code_inline)$/.test(c.type)).map(c => c.content).join(""));
    let n = 0;
    while (heads.has(n ? `${id}-${n}` : id)) n++;
    t.attrSet("id", n ? `${id}-${n}` : id);
    heads.add(n ? `${id}-${n}` : id);
  });
});

md.renderer.rules.link_open = (tokens, i, options, env, self) => {
  const { path, docs, at, course, heads } = env as { path: string; docs: string[]; at: string; course?: string; heads: Set<string> };
  const link = tokens[i]!;
  const href = String(link.attrGet("href"));
  if (/^(https?:|mailto:)/i.test(href)) link.attrSet("rel", "nofollow ugc noopener");
  else if (course) link.attrSet("href", href.replace(/^([a-z0-9-]+)\.md$/, `/course/${course}/$1`));
  else {
    // links between docs and to headings open here. Anything else has nowhere to go yet
    const url = URL.parse(href, "http://x/" + address(path)), to = url?.pathname.slice(1), part = url?.hash && headId(md.utils.lib.mdurl.decode(url.hash));
    if (to === address(path) && part && heads.has(part)) link.attrSet("href", "#" + part);
    else if (docs.some(d => d !== path && address(d) === to)) link.attrSet("href", at + to + (part && at !== "#" ? "#" + part : ""));
    else link.attrs = null;
  }
  return self.renderToken(tokens, i, options);
};

// TODO: show pictures once programs can have image files. Loading them from other sites would let those sites track people
md.renderer.rules.image = (tokens, i, _options, env: any) => {
  const name = md.utils.escapeHtml(tokens[i]!.content || "Picture"), img = env?.picture?.(tokens[i]!.attrGet("src"));
  return img ? `<img src="${md.utils.escapeHtml(img)}" alt="${name}">` : name;
};

/** at is the address all the docs are under */
export const renderDoc = (text: string, path: string, docs: string[], at: string) => md.render(text, { path, docs, at, heads: new Set() });
/** Lessons are ours, so they can have pictures and link to the rest of the site */
export const renderLesson = (text: string, course: string, picture: (file: string) => string | undefined) => md.render(text, { course, picture });

export function showDocs(box: HTMLElement, files: Record<string, string>, at: string, asked = "") {
  const docs = listDocs(Object.keys(files));
  const esc = md.utils.escapeHtml;
  const icon = (name: string) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;

  const button = (d: string, on: boolean) => {
    const name = esc(d.replace(/\.md$/i, ""));
    const sign = known[d.toLowerCase()];
    return `<a class="btn ${sign ? "is-known" : ""} ${on ? "is-selected" : ""}" ${on ? 'aria-current="page"' : ""} href="${esc(at + address(d))}" title="${esc(d)}" aria-label="${name}"><span>${icon(sign ?? "file-text")}<span class="cut">${name}</span></span></a>`;
  };

  // one line of buttons. The ones that don't fit go in the menu at the end
  const fit = () => {
    const nav = box.querySelector(".doc-tabs");
    if (!nav) return;
    const more = nav.querySelector("details")!;
    const [summary, menu] = more.children as unknown as [HTMLElement, HTMLElement];
    more.open = false;
    more.hidden = true;
    more.before(...menu.children);
    while (nav.scrollWidth > nav.clientWidth && nav.children.length > 2) {
      menu.prepend(more.previousElementSibling!);
      more.hidden = false;
      const open = menu.querySelector(".is-selected > span");
      summary.classList.toggle("is-selected", !!open);
      summary.innerHTML = `<span>${open?.innerHTML ?? `${menu.children.length} more`}${icon("chevron-down")}</span>`;
    }
  };

  const show = () => {
    const path = docs.find(d => address(d) === asked) ?? docs[0];
    if (!path) return box.innerHTML = `<p class="quiet">This program doesn't have any docs.</p>`;
    const text = files[path]!;
    box.innerHTML = `
      ${docs.length > 1 ? `<nav class="tabs doc-tabs" aria-label="Docs">${docs.map(d => button(d, d === path)).join("")}<details class="more"><summary class="btn"></summary><div></div></details></nav>` : ""}
      <div class="with-parts"><nav class="parts" aria-label="On this page" hidden></nav><article class="doc">${text.trim() ? renderDoc(text, path, docs, at) : `<p class="quiet">This file is empty.</p>`}</article></div>`;
    fit();
    // the two biggest sizes, without the title
    let heads = [...box.querySelectorAll<HTMLElement>(".doc > [id]")];
    if (heads.filter(h => h.tagName <= heads[0]!.tagName).length === 1) heads.shift();
    const sizes = [...new Set(heads.map(h => h.tagName))].sort().slice(0, 2);
    heads = heads.filter(h => sizes.includes(h.tagName));
    onLeave(listParts(box.querySelector(".parts")!, heads.length > 2 ? heads : []));
    if (location.hash) document.getElementById(md.utils.lib.mdurl.decode(location.hash.slice(1)))?.scrollIntoView(); // it wasn't here yet when the browser looked
  };
  const signal = untilLeave();
  addEventListener("click", e => {
    const more = box.querySelector<HTMLDetailsElement>(".doc-tabs details");
    if (more && !more.contains(e.target as Node)) more.open = false;
  }, { signal });
  show();
  let width = box.clientWidth;
  const watch = new ResizeObserver(() => { if (width !== (width = box.clientWidth)) fit(); });
  watch.observe(box);
  onLeave(() => watch.disconnect());
}
