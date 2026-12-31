// Starts each page. Going to another page only swaps <main>, so the header and sidebar stay where they are.
// Browsers without the Navigation API load every page from scratch
import { $, getMe, setSide, show, type Me } from "./page.ts";
import "./people/hover.ts";
import { here, leavePage, nextTurn } from "./visit.ts";

/** Call it once everything is loaded. Until then the last page stays up */
export type Swap = (me: Me) => void;
declare const tryAgain: () => void, loaded: () => void; // from theme.js
type Page = { default: (swap: Swap) => unknown };

// the ones that aren't here don't need a script
const pages = new Map<string | undefined, () => Promise<Page>>([
  ["account", () => import("./account/main.ts")],
  ["community", () => import("./community.ts")],
  ["course", () => import("./course.ts")],
  ["dev", () => import("./dev.ts")],
  ["help", () => import("./help.tsx")],
  ["learn", () => import("./learn.ts")],
  ["legal", () => import("./legal.ts")],
  ["news", () => import("./news/main.ts")],
  ["profile", () => import("./people/main.ts")],
  ["program", () => import("./program/main.ts")],
  ["reports", () => import("./reports.ts")],
  ["search", () => import("./search.ts")],
  ["settings", () => import("./settings.ts")],
  ["team", () => import("./team.ts")],
  ["tip", () => import("./upgrade.ts")],
  ["upgrade", () => import("./upgrade.ts")],
  ["teams", () => import("./teams.ts")],
]);
const start = async (name: string | undefined, swap: Swap) => {
  const script = pages.get(name)?.();
  if (script) await (await here(script)).default(swap);
  else swap(await getMe());
  document.querySelector("main")!.inert = false; // sending a form before this would put what you typed in the address
};

const isPage = (path: string) => /^\/([a-z]*|(profile|team|account)\/[^/]+|(program|course)\/.+)$/.test(path);
/** Links from before everything had slashes, like /program?id&code */
const fixOld = () => {
  const { pathname, search, hash } = location;
  const now = search === "?up" ? "/account/sign-up" : /^\/(program|team|course)$/.test(pathname) && search && (pathname + "/" + search.slice(1).replaceAll("&", "/") + hash).replace("/docs#", "/docs/");
  if (now) history.replaceState(null, "", now);
};
const saved = new Map<string, Promise<string>>();
/** A page's html, and its script so that's ready too */
const load = (path: string) => {
  const from = "/" + path.split("/")[1];
  let html = saved.get(from);
  if (!html) {
    saved.set(from, html = fetch(from).then(res => res.text()));
    html.then(text => pages.get(/ data-page="(\w+)"/.exec(text)?.[1])?.()).catch(() => saved.delete(from));
  }
  return html;
};

/** How far down you were on each page. Browsers don't agree on when to put you back, so this does it */
const places = new Map<string, number>();
let opening = false;

async function open(to: URL, reload: boolean, place?: number) {
  nextTurn();
  opening = true;
  fixOld();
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
  else if (place !== undefined) scrollTo(0, place);
  else if (!main.isConnected && !to.hash) scrollTo(0, 0); // the program screen swapped its tab by itself
  opening = false;
  $("said").textContent = document.title;
}

window.navigation?.addEventListener("navigate", e => {
  const to = new URL(e.destination.url), reload = e.info === "again", back = e.navigationType === "traverse";
  if (!opening) places.set(navigation.currentEntry!.key, scrollY); // not if that page never got to show up
  if (!e.canIntercept || e.navigationType === "reload" || e.downloadRequest !== null || e.formData || !isPage(to.pathname)) return;
  if (/^\/(account|course)\b/.test(to.pathname) && document.querySelector("meta[http-equiv]")) {
    // runner.ts blocks other sites' frames until a new page, and these have some. Links load one, but Back only changes the address
    if (back && e.destination.sameDocument && !e.hashChange) e.intercept({ handler: async () => location.reload() });
    return;
  }
  if (!reload && (e.hashChange || !back && e.destination.sameDocument)) return;
  // false means there's something it couldn't keep, so let the browser ask first
  if (!reload && !back && !dispatchEvent(new Event("beforeunload", { cancelable: true }))) return;
  if ($("side").matches(":modal")) $("side").close();
  const [, page, id] = to.pathname.split("/"), tab = !!id && location.pathname.split("/", 3).join() === `,${page},${id}`;
  e.intercept({
    scroll: "manual",
    focusReset: reload || tab ? "manual" : "after-transition",
    handler: () => open(to, reload, back ? places.get(e.destination.key) : undefined).catch(error => { console.error(error); location.reload(); }),
  });
});

// gets a page ready once you point at its link
if (window.navigation) addEventListener("pointerover", e => {
  const link = (e.target as Element).closest?.("a");
  if (link?.origin === location.origin && isPage(link.pathname)) load(link.pathname).catch(() => {});
});

fixOld();
const first = document.querySelector("main")!.dataset.page;
if (first !== "account") void getMe().then(me => show(me, first)); // the header doesn't have to wait for the rest
start(first, me => { loaded(); show(me, first); }).catch(error => { console.error(error); tryAgain(); });
