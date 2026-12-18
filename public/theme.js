// Light or dark, if you picked one in Settings. It's on its own so it runs before anything shows up, or the page would flash
const setTheme = () => { try { document.documentElement.dataset.theme = localStorage.getItem("theme") ?? ""; } catch {} };
setTheme();
addEventListener("storage", setTheme); // your other tabs change too
