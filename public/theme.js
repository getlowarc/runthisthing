// Light or dark, if you picked one in Settings. It's on its own so it runs before anything shows up, or the page would flash
const setTheme = () => { try { document.documentElement.dataset.theme = localStorage.getItem("theme") ?? ""; } catch {} };
setTheme();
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

// Right after an update, a page can ask for a file the site doesn't have yet, and then it stays blank. So it loads again, but only once
const tryAgain = () => {
  try {
    if (Date.now() - sessionStorage.triedAgain < 60_000) return loaded();
    sessionStorage.triedAgain = Date.now();
    setTimeout(() => location.reload(), 1000);
  } catch {}
};
addEventListener("error", e => { if (e.target.localName === "script" && e.target.src.startsWith(location.origin + "/assets/")) tryAgain(); }, true);
