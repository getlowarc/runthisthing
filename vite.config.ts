import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

// /learn opens learn.html and / opens index.html, same as the live site. The ones with made-up data come from tests/
const names: Plugin = {
  name: "names",
  transformIndexHtml: { order: "pre", handler: html => html.replaceAll('"../src/', '"/src/') }, // addresses with more slashes would look in the wrong folder
  configureServer: server => void server.middlewares.use((req, _res, next) => {
    const [, name, query = ""] = /^\/([a-z]*)(\?.*)?$/.exec((req.url ?? "").replace(/^\/(profile|program|full|team|course|account)\/[^?]*/, "/$1")) ?? [];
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
    const file = /^\/((sw|spy|pjs|pjs-lib|py|turtle|sql|lua|rb|c|cpp|cs|raylib|glsl|blocks)\.js|run\.svg|(xcc|cs)\.zip)(?=$|\?)/.exec(req.url ?? "")?.[0] ?? "/index.html";
    for (const [, name, value] of readFileSync("sandbox/_headers", "utf8").matchAll(/^  ([\w-]+): (.+)$/gm)) res.setHeader(name!, value!);
    res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : "text/html");
    res.end(readFileSync("sandbox" + file));
  }),
};

// app.ts opens each page's script through a tiny file. This gets it along with the rest, instead of after them
const early: Plugin = {
  name: "early",
  transformIndexHtml: { order: "post", handler: (_html, { bundle, filename }) => [...readFileSync(filename, "utf8").matchAll(/src="\.\.(\/src\/[^"]+)"/g)].flatMap(([, script]) =>
    Object.values(bundle ?? {}).filter(c => c.type === "chunk" && c.isDynamicEntry && c.facadeModuleId?.endsWith(script!)).map(c => ({ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: "/" + c.fileName }, injectTo: "head" as const }))) },
};

// It has to run before anything shows up, so it goes right in the page instead of making that wait for another file
const theme: Plugin = {
  name: "theme",
  transformIndexHtml: { order: "post", handler: (html, { bundle }) => bundle ? html.replace('<script src="/theme.js"></script>', () => `<script>\n${readFileSync("public/theme.js", "utf8")}</script>`) : html },
};

// Credits everything from node_modules that ends up in the site. npm run dev doesn't know that, so it shows what package.json has
const licenses: Plugin = {
  name: "licenses",
  transformIndexHtml: { order: "post", handler: (html, { bundle }) => {
    if (!html.includes("<!-- site -->")) return;
    const safe = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    const row = (names: string, license: string, text: string) => `<details><summary>${names} <span class="quiet">${license}</span></summary><pre>${safe(text.trim())}</pre></details>`;
    const used = bundle
      ? Object.values(bundle).flatMap(c => c.type === "chunk" ? c.moduleIds : []).map(id => /.*node_modules\/(@[^/]+\/)?[^/]+/.exec(id.replaceAll("\\", "/"))?.[0]).filter(x => x !== undefined)
      : Object.keys(JSON.parse(readFileSync("package.json", "utf8")).dependencies).map(name => "node_modules/" + name);
    const same = new Map<string, { names: string[]; license: string }>(); // a lot of them have the exact same one
    for (const folder of [...new Set(used)].sort()) {
      const { name, license } = JSON.parse(readFileSync(folder + "/package.json", "utf8")), files = readdirSync(folder).filter(f => /^(licen[cs]e|copying|notice)/i.test(f));
      if (!files.length) throw new Error(name + " has no license file, so pages/licenses.html can't credit it");
      const text = files.map(f => readFileSync(`${folder}/${f}`, "utf8").replaceAll("\r", "")).join("\n\n");
      if (!same.has(text)) same.set(text, { names: [], license });
      same.get(text)!.names.push(name);
    }
    const site = [...same].map(([text, { names, license }]) => row(names.join(", "), license, text)).join("\n");
    const pjs = row("Processing.js, tinylog lite, Lezer", "MIT", /\/\*([^]*?)\*\//.exec(readFileSync("sandbox/pjs-lib.js", "utf8"))![1]!);
    return html.replace("<!-- site -->", () => site).replace("<!-- pjs -->", () => `${pjs}\n${row("xcc", "MIT", readFileSync("sandbox/xcc.txt", "utf8"))}`);
  } },
};

// Cloudflare doesn't switch to an update everywhere at once, so for a minute a page can ask a place that has the other version for its files.
// Every version's files go in R2 before it's live, and the server looks there when one is missing. If this doesn't work, the update stops
const keep: Plugin = {
  name: "keep",
  writeBundle() {
    if (process.env.WORKERS_CI_BRANCH !== "main") return;
    const list = "node_modules/.keep.json";
    writeFileSync(list, JSON.stringify(readdirSync("dist/assets").map(name => ({ key: "assets/" + name, file: "dist/assets/" + name }))));
    execSync(`npx wrangler r2 bulk put runthisthing --remote --filename ${list}`, { stdio: "inherit" });
  },
};

const site = "https://runthisthing.com", safe = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
/** What search engines and link previews read. Programs get theirs from the server, see pages.ts */
const tags = (path: string, title: string, about: string) => `<link rel="canonical" href="${site}${path}">
  ${[["og:site_name", "RunThisThing"], ["og:type", "website"], ["og:title", title], ["og:description", about], ["og:url", site + path], ["og:image", site + "/share.png"], ["og:image:alt", "RunThisThing"]].map(([name, text]) => `<meta property="${name}" content="${text}">`).join("\n  ")}
  <meta name="twitter:card" content="summary_large_image">`;
const seo: Plugin = {
  name: "seo",
  transformIndexHtml: (html, { path }) => html.replace(/<title>(.*?)<\/title>\s*<meta name="description" content="(.*?)">/, (all, title, about) => `${all}\n  ${tags(path.replace(/^\/(index)?|\.html$/g, (part: string) => part.startsWith("/") ? "/" : ""), title, about)}`),
  // every course and lesson gets its own copy of course.html, so they have their own titles and made-up addresses are a 404
  writeBundle({ dir }) {
    const page = readFileSync(dir + "/course.html", "utf8");
    const save = (path: string, title: string, about: string) => writeFileSync(`${dir}${path}.html`, page.replace(/<title>.*?<\/title>/, () => `<title>${safe(title)}</title>\n  <meta name="description" content="${safe(about)}">\n  ${tags(path, safe(title), safe(about))}`));
    for (const id of coursesIn("courses")) {
      const { name, units } = JSON.parse(readFileSync(`courses/${id}/course.json`, "utf8")), all: { id: string; name: string }[] = units.flatMap((u: any) => u.lessons), at = "/course/" + id;
      mkdirSync(dir + at, { recursive: true });
      save(at, name, `${all.length} lessons on RunThisThing: ${units.map((u: any) => u.name).join(", ")}.`);
      for (const l of all) {
        const file = `courses/${id}/${l.id}.md`, start = existsSync(file) ? readFileSync(file, "utf8").split(/\r?\n\s*\r?\n/).find(part => /^\w/.test(part)) : undefined;
        save(`${at}/${l.id}`, `${l.name} - ${name}`, start?.replace(/!?\[(.*?)\]\(.*?\)/g, "$1").replace(/[*`]/g, "").replace(/\s+/g, " ") ?? `Part of ${name} on RunThisThing.`);
      }
    }
  },
};

// Every lesson with a discussion, for the server. The made-up ones never go on the real site
const coursesIn = (folder: string) => readdirSync(folder).filter(id => existsSync(`${folder}/${id}/course.json`));
const lessons: Plugin = {
  name: "lessons",
  generateBundle() {
    const found = ["courses", ...process.env.WORKERS_CI ? [] : ["tests/courses"]].flatMap(folder => coursesIn(folder).flatMap(id =>
      JSON.parse(readFileSync(`${folder}/${id}/course.json`, "utf8")).units.flatMap((u: any) => u.lessons).filter((l: any) => !l.quiz && !l.test).map((l: any) => `${id}.${l.id}`)));
    this.emitFile({ type: "asset", fileName: "lessons.json", source: JSON.stringify(found) });
  },
};

export default defineConfig(({ command }) => command === "build" ? {
  root: "pages",
  publicDir: "../public",
  plugins: [react(), early, licenses, theme, seo, lessons, keep],
  build: { outDir: "../dist", emptyOutDir: true, cssTarget: false, // otherwise it rewrites light-dark(), and the code colors go away
    modulePreload: { polyfill: false }, // browsers with light-dark() don't need it
    rolldownOptions: { input: readdirSync("pages").map(f => "pages/" + f) } },
} : {
  plugins: [programs, react(), names, licenses],
  server: { open: true, proxy: { "/api": { target: "http://localhost:8787", changeOrigin: true, ws: true } } }, // needs npm run server too
});
