import react from "@vitejs/plugin-react";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

// /learn opens learn.html and / opens index.html, same as the live site. The ones with made-up data come from tests/
const names: Plugin = {
  name: "names",
  transformIndexHtml: { order: "pre", handler: html => html.replaceAll('"../src/', '"/src/') }, // addresses with more slashes would look in the wrong folder
  configureServer: server => void server.middlewares.use((req, _res, next) => {
    const [, name, query = ""] = /^\/([a-z]*)(\?.*)?$/.exec((req.url ?? "").replace(/^\/program\/[^/?]+\/full(?=$|\?)/, "/full").replace(/^\/(profile|program|team|course|account)\/[^?]*/, "/$1")) ?? [];
    const page = name === "" ? "index" : name, folder = page && ["pages", "tests"].find(f => existsSync(`${f}/${page}.html`));
    if (folder) req.url = `/${folder}/${page}.html${query}`;
    next();
  }),
};

// name.localhost:5173 plays the part of name.runthisthing.dev
const programs: Plugin = {
  name: "programs",
  configureServer: server => void server.middlewares.use((req, res, next) => {
    if (!/\.localhost(:\d+)?$/.test(req.headers.host ?? "")) return next();
    const file = /^\/(sw|spy)\.js(?=$|\?)/.exec(req.url ?? "")?.[0] ?? "/index.html";
    for (const [, name, value] of readFileSync("sandbox/_headers", "utf8").matchAll(/^  ([\w-]+): (.+)$/gm)) res.setHeader(name!, value!);
    res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : "text/html");
    res.end(readFileSync("sandbox" + file));
  }),
};

export default defineConfig(({ command }) => command === "build" ? {
  root: "pages",
  publicDir: "../public",
  plugins: [react()],
  build: { outDir: "../dist", emptyOutDir: true, cssTarget: false, // otherwise it rewrites light-dark(), and the code colors go away
    rolldownOptions: { input: readdirSync("pages").map(f => "pages/" + f) } },
} : {
  plugins: [programs, react(), names],
  server: { open: true, proxy: { "/api": "http://localhost:8787" } }, // needs npm run server too
});
