// Starts each page. Going to another page only swaps <main>, so the header and sidebar stay where they are.
// Browsers without the Navigation API load every page from scratch
import { $, getMe, setSide, show, type Me } from "./page.ts";
import { here, leavePage, nextTurn } from "./visit.ts";

/** Call it once everything is loaded. Until then the last page stays up */
export type Swap = (me: Me) => void;
type Page = { default: (swap: Swap) => unknown };

// the ones that aren't here don't need a script
const pages = new Map<string | undefined, () => Promise<Page>>([
  ["account", () => import("./account/main.ts")],
  ["community", () => import("./community.ts")],
  ["course", () => import("./course.ts")],
  ["learn", () => import("./learn.ts")],
  ["legal", () => import("./legal.ts")],
  ["news", () => import("./news/main.ts")],
  ["profile", () => import("./people/main.ts")],
  ["program", () => import("./program/main.ts")],
  ["reports", () => import("./reports.ts")],
  ["search", () => import("./search.ts")],
  ["settings", () => import("./settings.ts")],
  ["team", () => import("./team.ts")],
  ["teams", () => import("./teams.ts")],
]);
const start = async (name: string | undefined, swap: Swap) => {
  const script = pages.get(name)?.();
  if (script) await (await here(script)).default(swap);
  else swap(await getMe());
};

const isPage = (path: string) => /^\/([a-z]*|profile\/[^/]+)$/.test(path);
const saved = new Map<string, Promise<string>>();
/** A page's html, and its script so that's ready too */
const load = (path: string) => {
  const from = path.startsWith("/profile/") ? "/profile" : path;
  let html = saved.get(from);
  if (!html) {
    saved.set(from, html = fetch(from).then(res => res.text()));
    html.then(text => pages.get(/ data-page="(\w+)"/.exec(text)?.[1])?.()).catch(() => saved.delete(from));
  }
  return html;
};

async function open(to: URL, reload: boolean) {
  nextTurn();
  const next = new DOMParser().parseFromString(await here(load(to.pathname)), "text/html");
  const main = next.querySelector("main")!, y = scrollY;
  let part: HTMLElement | null = null;
  await start(main.dataset.page, me => {
    leavePage();
    document.querySelector("main")!.replaceWith(main);
    document.title = next.title;
    setSide(next.getElementById("side")!.dataset.closed);
    show(me, main.dataset.page);
    $("q").value = to.searchParams.get("q") ?? "";
    scrollTo(0, 0);
    part = $(to.hash.slice(1));
    part?.scrollIntoView();
  });
  if (reload) scrollTo(0, y);
  else if (!main.isConnected && !to.hash) scrollTo(0, 0); // the program screen swapped its tab by itself
  $("said").textContent = document.title;
}

window.navigation?.addEventListener("navigate", e => {
  const to = new URL(e.destination.url), reload = e.info === "again", back = e.navigationType === "traverse";
  if (!e.canIntercept || e.navigationType === "reload" || e.downloadRequest !== null || e.formData || !isPage(to.pathname)) return;
  if (!reload && (e.hashChange || !back && e.destination.sameDocument)) return;
  // false means there's something it couldn't keep, so let the browser ask first
  if (!reload && !back && !dispatchEvent(new Event("beforeunload", { cancelable: true }))) return;
  if ($("side").matches(":modal")) $("side").close();
  const tab = !!to.search && to.pathname === location.pathname && to.search.split("&")[0] === location.search.split("&")[0];
  e.intercept({
    scroll: back ? "after-transition" : "manual",
    focusReset: reload || tab ? "manual" : "after-transition",
    handler: () => open(to, reload).catch(error => { console.error(error); location.reload(); }),
  });
});

// gets a page ready once you point at its link
if (window.navigation) addEventListener("pointerover", e => {
  const link = (e.target as Element).closest?.("a");
  if (link?.origin === location.origin && isPage(link.pathname)) load(link.pathname).catch(() => {});
});

const first = document.querySelector("main")!.dataset.page;
if (first !== "account") void getMe().then(me => show(me, first)); // the header doesn't have to wait for the rest
void start(first, me => show(me, first));
