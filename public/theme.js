// Light or dark, if you picked one in Settings. It's on its own so it runs before anything shows up, or the page would flash
const setTheme = () => { try { document.documentElement.dataset.theme = localStorage.getItem("theme") ?? ""; } catch {} };
setTheme();
addEventListener("storage", setTheme); // your other tabs change too

// Right after an update, a page can ask for a file the site doesn't have yet, and then it stays blank. So it loads again, but only once
const tryAgain = () => {
  try {
    if (Date.now() - sessionStorage.triedAgain < 60_000) return;
    sessionStorage.triedAgain = Date.now();
    setTimeout(() => location.reload(), 1000);
  } catch {}
};
addEventListener("error", e => { if (e.target.localName === "script" && e.target.src.startsWith(location.origin + "/assets/")) tryAgain(); }, true);
