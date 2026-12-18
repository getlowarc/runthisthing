// The Docs screen: every .md file in a program, as safe HTML
import MarkdownIt from "markdown-it";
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

md.core.ruler.push("smaller headings", state => {
  for (const t of state.tokens) if (t.type.startsWith("heading")) t.tag = `h${Math.min(6, +t.tag[1]! + 1)}`;
});

md.renderer.rules.link_open = (tokens, i, options, env, self) => {
  const { path, docs, at, course } = env as { path: string; docs: string[]; at: string; course?: string };
  const link = tokens[i]!;
  const href = String(link.attrGet("href"));
  if (/^(https?:|mailto:)/i.test(href)) link.attrSet("rel", "nofollow ugc noopener");
  else if (course) link.attrSet("href", href.replace(/^([a-z0-9-]+)\.md$/, `/course/${course}/$1`));
  else {
    // links between docs open here. Anything else has nowhere to go yet, even headings
    const to = URL.parse(href, "http://x/" + address(path))?.pathname.slice(1);
    if (docs.some(d => d !== path && address(d) === to)) link.attrSet("href", at + to);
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
export const renderDoc = (text: string, path: string, docs: string[], at: string) => md.render(text, { path, docs, at });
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
    const nav = box.querySelector("nav");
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
      <article class="doc">${text.trim() ? renderDoc(text, path, docs, at) : `<p class="quiet">This file is empty.</p>`}</article>`;
    fit();
  };
  const signal = untilLeave();
  addEventListener("click", e => {
    const more = box.querySelector("details");
    if (more && !more.contains(e.target as Node)) more.open = false;
  }, { signal });
  show();
  let width = box.clientWidth;
  const watch = new ResizeObserver(() => { if (width !== (width = box.clientWidth)) fit(); });
  watch.observe(box);
  onLeave(() => watch.disconnect());
}
