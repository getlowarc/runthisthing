// Light or dark, and your color preset, if you picked them in Settings. It's on its own so it runs before anything shows up, or the page would flash
const night = matchMedia("(prefers-color-scheme: dark)");
const setTheme = () => {
  try {
    const root = document.documentElement, theme = root.dataset.theme = localStorage.getItem("theme") ?? "";
    const colors = JSON.parse(localStorage.getItem("colors"))?.[theme || (night.matches ? "dark" : "light")];
    root.style.cssText = colors ?? "";
    root.toggleAttribute("data-colors", !!colors);
  } catch {}
};
setTheme();
night.addEventListener("change", setTheme);
addEventListener("storage", setTheme); // your other tabs change too

// The logo runs while something loads, if that takes a while. where gives nothing once it's done
const addRunner = where => setTimeout(async () => {
  try {
    const svg = where() && await (await fetch("/run.svg")).text();
    if (!where()?.querySelector(".run")) where()?.insertAdjacentHTML("beforeend", svg);
  } catch {}
}, 500);
let loading = true;
addRunner(() => loading ? document.querySelector('main:not(.legal, .settings, [data-page="missing"])') : null); // those already have something to look at
const loaded = () => {
  loading = false;
  document.querySelector("main > .run")?.remove();
};

// For about a minute after an update, a page can ask for files the site doesn't have yet, and then it stays blank.
// So it keeps loading again for that long. After two minutes it's a new problem, and it can try again
let trying; // several files can be missing at once
const tryAgain = () => {
  try {
    const past = Date.now() - (sessionStorage.triedAgain ?? 0), first = past > 120_000;
    if (first) sessionStorage.triedAgain = Date.now();
    else if (past > 60_000 && !trying) return loaded();
    trying ??= setTimeout(async () => {
      // Safari remembers a file was missing and won't ask for it again, unless something else does
      const files = [...document.querySelectorAll('[src^="/assets/"], [href^="/assets/"]')].map(e => e.src || e.href);
      await Promise.allSettled(files.map(file => fetch(file, { cache: "reload", signal: AbortSignal.timeout(5000) })));
      location.reload();
    }, first ? 1000 : 4000);
  } catch {}
};
addEventListener("error", e => { if (e.target.localName === "script" && e.target.src.startsWith(location.origin + "/assets/")) tryAgain(); }, true);
