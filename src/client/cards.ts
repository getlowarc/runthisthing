// Cards and grids of them, for the pages that aren't React
import { api } from "./account/account.ts";
import { openMenu, type Item } from "./menu.ts";
import { $, esc, icon, personLink, picks, short, typeIcon, typeNames } from "./page.ts";
import { send } from "./send.ts";
import { tell } from "./tell.ts";

/** icon is for when there's no picture. counts go at the bottom. With dots it gets a [...], see cardMenu. With picked it's one you select instead of open */
export type Card = { name: string; url: string; icon: string; img?: string; by?: string; byNick?: string; counts?: string; newTab?: boolean; dots?: string; picked?: boolean };
type Got<C> = { cards: C[]; more: boolean };

export const count = (icon: string, n: number, word: string) => `<span title="${n} ${word}"><svg role="img" aria-label="${word}"><use href="#${icon}"/></svg>${short.format(n)}</span>`;

export const pickDot = `<span class="pick-dot"></span>`;
/** The [...] in a card's top right corner. id is what cardMenu gives back */
export const cardDots = (id: string, name: string, style = "") => `<button type="button" class="btn btn-icon card-dots" value="${esc(id)}" ${style && `style="${style}"`} aria-label="Options for ${esc(name)}" aria-haspopup="menu">${icon("dots")}</button>`;
/** For a click on a box of cards. Opens that card's menu, and gives back true if it was one */
export const cardMenu = (e: Event, items: (id: string, button: HTMLButtonElement) => Item[]) => {
  const b = (e.target as Element).closest<HTMLButtonElement>(".card-dots");
  if (b) openMenu(b, items(b.value, b));
  return !!b;
};
export const card = ({ name, url, icon: i, img, by, byNick, counts, newTab, dots, picked }: Card, state = "normal") => `<article class="card is-${state}" ${/disabled|loading/.test(state) ? "inert" : ""}>
  ${img ? `<img class="card-thumb" loading="lazy" src="${img}" alt="">` : `<div class="card-thumb card-empty" data-look="${i}">${icon(i)}</div>`}
  <div class="card-info">
    ${picked === undefined ? `<a class="card-name" dir="auto" href="${url}" ${newTab ? `target="_blank"` : ""} title="${esc(name)}">${esc(name)}</a>`
      : `<button type="button" class="card-name" dir="auto" aria-pressed="${picked}" title="${esc(name)}">${esc(name)}</button>${pickDot}`}
    ${by ? personLink(by, byNick, "card-by") : ""}
    ${counts ? `<div class="card-counts">${counts}</div>` : ""}
  </div>
  ${dots ? cardDots(dots, name) : ""}
</article>`;

// load(sort, page) gives back { cards, more }, or nothing if it didn't work
export const cardGrid = <C extends Card>(row: HTMLElement, box: HTMLElement, sorts: string[], load: (sort: string, page: number) => Got<C> | undefined | Promise<Got<C> | undefined>, none = "") => {
  box.innerHTML = `<div class="cards"></div><button class="btn btn-second show-more can-load" hidden><span>Show More</span></button>`;
  const [grid, more] = box.children as unknown as [HTMLElement, HTMLButtonElement];
  let sort: string, page = 0, seen = new Set<string>(), latest: object;
  const next = async () => {
    const mine = latest = {};
    const got = await load(sort, page);
    if (latest !== mine) return; // you picked another sort since
    if (!got) return;
    more.hidden = !got.more;
    if (!page) { grid.replaceChildren(); seen = new Set(); }
    // the list can move while you read it, so skip ones you already have
    const fresh = got.cards.filter(c => !seen.has(c.url));
    for (const c of fresh) seen.add(c.url);
    if (!page && !fresh.length && none) grid.innerHTML = none;
    const from = grid.children.length;
    grid.insertAdjacentHTML("beforeend", fresh.map(c => card(c)).join(""));
    if (page++) grid.children[from]?.querySelector("a")!.focus({ preventScroll: true }); // keyboards carry on from the new ones
  };
  const start = (by: string) => { sort = by; page = 0; return next(); };
  picks(row, "Sort", sorts, sorts[0], start);
  more.onclick = () => send(more, next);
  return start(sorts[0]!);
};
export const sortHere = <C extends Card>(all: C[], sorts: Record<string, (a: C, b: C) => number>, step: number) => (by: string, page: number) => ({ cards: all.toSorted(sorts[by]).slice(page * step, (page + 1) * step), more: all.length > (page + 1) * step });
/** A program's card */
export const toCard = (p: any): Card & { likes: number } => ({
  name: p.name, url: "/program/" + p.id, icon: typeIcon(p.type), img: p.img, by: p.by, byNick: p.byNick, likes: p.likes, newTab: true,
  counts: count("thumb-up", p.likes, "likes") + count("git-fork", p.forks, "forks") + count("users", p.developers, "collaborators"),
});

/** A dropdown of every type of program */
export const fillTypes = (types: HTMLSelectElement) => { types.innerHTML = `<button><selectedcontent></selectedcontent></button>${Object.entries({ "": "All types", ...typeNames }).map(([type, name]) => `<option value="${type}">${name}</option>`).join("")}`; };

export const findPrograms = (sort: string, page = 0, q = "", type = "") => api(`/programs?sort=${sort.toLowerCase()}&page=${page}&q=${encodeURIComponent(q)}&type=${type}`);
/** The grid on Community and Search. first is its first page, already loaded. types is a dropdown that picks what kind */
export const programGrid = (sorts: string[], first: Awaited<ReturnType<typeof findPrograms>>, q = "", types?: HTMLSelectElement) => {
  let ready: typeof first | undefined = first;
  if (types) types.onchange = () => $("sort").querySelector("[aria-pressed=true]").click();
  return cardGrid($("sort"), $("page"), sorts, async (sort, page) => {
    const { data, error } = ready ?? await findPrograms(sort, page, q, types?.value);
    ready = undefined;
    tell(error);
    return error ? undefined : { cards: data.programs.map(toCard), more: data.more };
  }, types && `<p class="none">No programs yet.</p>`);
};
