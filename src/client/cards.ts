// Grids of program cards, for the pages that aren't React
import { api } from "./account/account.ts";
import { $, esc, personLink, pick, short } from "./page.ts";

export type Card = [name: string, by: string, likes: number, forks: number, developers: number, img?: string, id?: string, nick?: string];
type Got = { programs: Card[]; more: boolean };

export const count = (icon: string, n: number, word: string) => `<span title="${n} ${word}"><svg role="img" aria-label="${word}"><use href="#${icon}"/></svg>${short.format(n)}</span>`;
export const card = ([name, by, likes, forks, devs, img, id, nick]: Card, state = "normal") => `<article class="card is-${state}" ${/disabled|loading/.test(state) ? "inert" : ""}>
  ${img ? `<img class="card-thumb" src="${img}" alt="">` : `<div class="card-thumb card-empty"><svg aria-hidden="true"><use href="#player-play"/></svg></div>`}
  <div class="card-info">
    <a class="card-name" href="/program/${id}" target="_blank" title="${esc(name)}">${esc(name)}</a>
    ${personLink(by, nick, "card-by")}
    <div class="card-counts">${count("thumb-up", likes, "likes")}${count("git-fork", forks, "forks")}${count("users", devs, "developers")}</div>
  </div>
</article>`;

// load(sort, page) gives back { programs, more }, or nothing if it didn't work
export const cardGrid = (row: HTMLElement, box: HTMLElement, sorts: string[], load: (sort: string, page: number) => Got | undefined | Promise<Got | undefined>) => {
  box.innerHTML = `<div class="cards"></div><button class="btn btn-second show-more can-load" hidden><span>Show more</span></button>`;
  const [cards, more] = box.children as unknown as [HTMLElement, HTMLButtonElement];
  let sort: string, page = 0, seen = new Set<string | undefined>(), latest: object;
  const next = async () => {
    const mine = latest = {};
    more.classList.add("is-loading");
    const got = await load(sort, page);
    if (latest !== mine) return; // you picked another sort since
    more.classList.remove("is-loading");
    if (!got) return;
    more.hidden = !got.more;
    if (!page) { cards.replaceChildren(); seen = new Set(); }
    // the list can move while you read it, so skip ones you already have
    const fresh = got.programs.filter(p => !p[6] || !seen.has(p[6]));
    for (const p of fresh) seen.add(p[6]);
    const from = cards.children.length;
    cards.insertAdjacentHTML("beforeend", fresh.map(p => card(p)).join(""));
    if (page++) cards.children[from]?.querySelector("a")!.focus({ preventScroll: true }); // keyboards carry on from the new ones
  };
  const start = (by: string) => { sort = by; page = 0; return next(); };
  row.innerHTML = sorts.map((by, i) => `<button class="btn${i ? "" : " is-selected"}" value="${by}" aria-pressed="${!i}"><span>${by}</span></button>`).join("");
  pick(row, b => {
    for (const other of row.children) other.ariaPressed = String(other === b);
    start(b.value);
  });
  more.onclick = next;
  return start(sorts[0]!);
};
export const sortHere = (all: Card[], sorts: Record<string, (a: Card, b: Card) => number>, step: number) => (by: string, page: number) => ({ programs: all.toSorted(sorts[by]).slice(page * step, (page + 1) * step), more: all.length > (page + 1) * step });
export const toCard = (p: any): Card => [p.name, p.by, p.likes, p.forks, p.developers, p.img, p.id, p.byNick];

export const findPrograms = (sort: string, page = 0, q = "") => api(`/programs?sort=${sort.toLowerCase()}&page=${page}&q=${encodeURIComponent(q)}`);
/** The grid on Community and Search. first is its first page, already loaded */
export const programGrid = (sorts: string[], first: Awaited<ReturnType<typeof findPrograms>>, q = "") => {
  const problem = document.querySelector("main [role=alert]")!;
  let ready: typeof first | undefined = first;
  return cardGrid($("sort"), $("page"), sorts, async (sort, page) => {
    const { data, error } = ready ?? await findPrograms(sort, page, q);
    ready = undefined;
    problem.textContent = error;
    return error ? undefined : { programs: data.programs.map(toCard), more: data.more };
  });
};
