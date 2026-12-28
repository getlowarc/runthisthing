// What search engines and link previews read: each program's title and description, and a list of every program
import type { D1Database } from "@cloudflare/workers-types";
import { Router } from "express";
import { img, type } from "./programs.ts";

const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

/** asset gets a page from dist/ */
export function pages(db: D1Database, site: string, asset: (path: string) => Promise<Response>) {
  const router = Router();

  router.get(["/program/:id{/*rest}", "/full/:id"], async (req, res) => {
    const [page, p] = await Promise.all([
      asset(req.path.startsWith("/full/") ? "/full" : "/program"),
      db.prepare(`SELECT p.id, p.name, ${img}, ${type}, coalesce(nullif(o.nick, ''), o.name) AS by FROM programs p JOIN people o ON o.id = p.owner WHERE p.id = ? AND p.private = 0`)
        .bind(req.params.id).first<{ id: string; name: string; img: string; type: string | null; by: string }>(),
    ]);
    for (const [name, value] of page.headers) if (!/^(etag|content-(length|encoding))$/i.test(name)) res.set(name, value);
    const html = await page.text();
    if (!p) return void res.status(404).send(html); // the page says it's gone
    const about = `${p.type === "pjs" ? "A PJS program" : p.type === "python" ? "A Python program" : p.type === "sql" ? "An SQL program" : p.type === "lua" ? "A Lua program" : p.type === "ruby" ? "A Ruby program" : p.type === "c" ? "A C program" : p.type === "shader" ? "A shader" : p.type === "blocks" ? "A blocks program" : "A webpage"} by ${p.by} on RunThisThing.`, url = `${site}/program/${p.id}`;
    const tags = [["og:site_name", "RunThisThing"], ["og:type", "website"], ["og:title", p.name], ["og:description", about], ["og:url", url], ["og:image", site + (p.img || "/share.png")]];
    const head = `<title>${esc(p.name)}</title>
  <meta name="description" content="${esc(about)}">
  <link rel="canonical" href="${esc(url)}">
  ${tags.map(([name, value]) => `<meta property="${name}" content="${esc(value!)}">`).join("\n  ")}
  <meta name="twitter:card" content="summary_large_image">${req.path.startsWith("/full/") ? "" : `
  <link rel="preload" href="/api/programs/${p.id}" as="fetch" crossorigin>`}`;
    res.send(html.replace(/<title>.*?<\/title>/, () => head)); // a function, or a $ in a name would mean something
  });

  // ponytail: one sitemap can only have 50,000 pages. Split it up once there are more
  router.get("/sitemap.xml", async (_req, res) => {
    const [{ results }, lessons] = await Promise.all([
      db.prepare("SELECT id, updated FROM programs WHERE private = 0 ORDER BY updated DESC LIMIT 49000").all<{ id: string; updated: number }>(),
      asset("/lessons.json").then(res => res.json() as Promise<string[]>), // course.lesson
    ]);
    const urls = ["/", "/community", "/learn", "/teams", "/legal", ...new Set(lessons.flatMap(at => ["/course/" + at.split(".")[0], "/course/" + at.replace(".", "/")]))].map(path => `<url><loc>${site}${path}</loc></url>`);
    for (const p of results) urls.push(`<url><loc>${site}/program/${p.id}</loc><lastmod>${new Date(p.updated).toISOString()}</lastmod></url>`);
    res.set("Cache-Control", "public, max-age=3600").type("xml").send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
  });
  return router;
}
