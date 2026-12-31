// What search engines and link previews read: the title and description of each program, profile and team, and a list of every program
import type { D1Database } from "@cloudflare/workers-types";
import { Router, type Request, type Response as Reply } from "express";
import { counts } from "../things.ts";
import { readCode } from "../blobs.ts";
import { img, type } from "./programs.ts";

const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const kinds: Record<string, string> = { pjs: "A PJS program", python: "A Python program", sql: "An SQL program", lua: "A Lua program", ruby: "A Ruby program", c: "A C program", cpp: "A C++ program", csharp: "A C# program", shader: "A shader", blocks: "A blocks program", p5: "A p5.js program" };

/** The first paragraph of a program's README, without the Markdown */
export function intro(files: Record<string, string>) {
  const readme = Object.keys(files).find(name => name.toLowerCase() === "readme.md");
  const text = (files[readme ?? ""] ?? "").replace(/```[^]*?(```|$)/g, "").split(/\n\s*\n|^#.*$/m).map(part => part.trim()).find(part => /^[\p{L}\p{N}*_["']/u.test(part) && !/^[*_-] /.test(part)) ?? "";
  const plain = text.replace(/!?\[(.*?)\]\(.*?\)/g, "$1").replace(/[*`]/g, "").replace(/\s+/g, " ");
  return plain.length > 160 ? plain.slice(0, 160).replace(/\s+\S*$/, "") + "..." : plain;
}

type Head = { title: string; name: string; about: string; path: string; img: string; big?: boolean; data: object; more?: string };

/** asset gets a page from dist/ */
export function pages(db: D1Database, site: string, asset: (path: string) => Promise<Response>) {
  const router = Router();

  /** Sends a page with its own title and all that. fill puts the name and such in the page itself, until its script takes over */
  async function send(res: Reply, from: string, head: Head | undefined, fill: (html: string) => string = html => html) {
    const page = await asset(from);
    for (const [name, value] of page.headers) if (!/^(etag|content-(length|encoding))$/i.test(name)) res.set(name, value);
    const html = await page.text();
    if (!head) return void res.status(404).send(html); // the page says it's gone
    const { title, name, about, path, img, big, data, more = "" } = head, url = site + path;
    const tags = [["og:site_name", "RunThisThing"], ["og:type", "website"], ["og:title", name], ["og:description", about], ["og:url", url], ["og:image", site + (img || "/share.png")]];
    const words = `<title>${esc(title)}</title>
  <meta name="description" content="${esc(about)}">
  <link rel="canonical" href="${esc(url)}">
  ${tags.map(([name, value]) => `<meta property="${name}" content="${esc(value!)}">`).join("\n  ")}
  <meta name="twitter:card" content="${big || !img ? "summary_large_image" : "summary"}">
  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...data }).replaceAll("<", "\\u003c")}</script>${more}`;
    res.send(fill(html).replace(/<title>.*?<\/title>/, () => words)); // a function, or a $ in a name would mean something
  }

  const person = (name: string, nick: string) => ({ "@type": "Person", name: nick || name, alternateName: name, url: `${site}/profile/${name}` });

  router.get(["/program/:id{/*rest}", "/full/:id"], async (req: Request, res) => {
    const { id } = req.params, full = req.path.startsWith("/full/");
    const [p, code] = await Promise.all([
      db.prepare(`SELECT p.id, p.name, p.created, p.updated, ${img}, ${type}, o.name AS by, o.nick, 1 + (SELECT count(*) FROM likes WHERE program = p.id AND ${counts("likes.person")}) AS votes, (SELECT count(*) FROM programs WHERE forked_from = p.id AND private = 0) AS forks
        FROM programs p JOIN people o ON o.id = p.owner WHERE p.id = ? AND p.private = 0`)
        .bind(id).first<{ id: string; name: string; created: number; updated: number; img: string; type: string | null; by: string; nick: string; votes: number; forks: number }>(),
      full ? undefined : readCode(db, "SELECT code FROM programs WHERE id = ? AND private = 0", id).catch(() => undefined),
    ]);
    if (!p) return send(res, full ? "/full" : "/program", undefined);
    const by = p.nick || p.by, path = `/program/${p.id}`, start = intro(JSON.parse(code?.text ?? "{}"));
    await send(res, full ? "/full" : "/program", {
      title: `${p.name} by ${by}`, name: p.name, path, img: p.img, big: true,
      about: `${kinds[p.type ?? ""] ?? "A webpage"} by ${by} on RunThisThing. ${start || `${count(p.votes, "vote")}, ${count(p.forks, "fork")}.`}`,
      data: { "@type": "SoftwareSourceCode", name: p.name, url: site + path, author: person(p.by, p.nick), dateCreated: new Date(p.created).toISOString(), dateModified: new Date(p.updated).toISOString(), ...p.img && { image: site + p.img } },
      more: full ? "" : `\n  <link rel="preload" href="/api/programs/${p.id}" as="fetch" crossorigin>`,
    }, html => html.replace('<div id="top"></div>', () => `<div id="top"><div class="program-top"><div class="program-name"><h1>${esc(p.name)}</h1><p class="quiet">by <a href="/profile/${p.by}">${esc(by)}</a></p></div></div></div>`));
  });

  const picture = (of: string) => `(SELECT ${img} FROM programs p WHERE p.id = ${of}.picture AND p.private = 0) AS img`;

  router.get("/profile/:name", async (req, res) => {
    const who = await db.prepare(`SELECT name, nick, bio, joined, ${picture("people")}, (SELECT count(*) FROM programs WHERE owner = people.id AND private = 0) AS programs FROM people WHERE name = ?`)
      .bind(req.params.name).first<{ name: string; nick: string; bio: string; joined: number; img: string | null; programs: number }>();
    if (!who) return send(res, "/profile", undefined);
    const { name, nick, bio } = who, path = "/profile/" + name, title = nick ? `${nick} (@${name})` : name;
    await send(res, "/profile", {
      title, name: title, path, img: who.img ?? "", about: `${nick || name} has ${count(who.programs, "program")} on RunThisThing. ${bio}`.trim(),
      data: { "@type": "ProfilePage", dateCreated: new Date(who.joined).toISOString(), mainEntity: { ...person(name, nick), ...bio && { description: bio }, ...who.img && { image: site + who.img } } },
    }, html => html.replace('<div id="profile"></div>', () => `<div id="profile"><header class="profile-top"><div class="profile-who"><span class="avatar"></span><div class="profile-name"><h1>${esc(nick || name)}</h1><span class="quiet">@${name}</span></div></div>${bio && `<p class="profile-bio">${esc(bio)}</p>`}</header></div>`));
  });

  router.get("/team/:name", async (req, res) => {
    const t = await db.prepare(`SELECT name, bio, created, ${picture("teams")}, (SELECT count(*) FROM team_members WHERE team = teams.id) AS members, (SELECT count(*) FROM team_programs JOIN programs p ON p.id = program WHERE team = teams.id AND p.private = 0) AS programs FROM teams WHERE name = ?`)
      .bind(req.params.name).first<{ name: string; bio: string; created: number; img: string | null; members: number; programs: number }>();
    if (!t) return send(res, "/team", undefined);
    const { name, bio } = t, path = "/team/" + encodeURIComponent(name);
    await send(res, "/team", {
      title: name, name, path, img: t.img ?? "", about: `A team on RunThisThing with ${count(t.members, "member")} and ${count(t.programs, "program")}. ${bio}`.trim(),
      data: { "@type": "ProfilePage", dateCreated: new Date(t.created).toISOString(), mainEntity: { "@type": "Organization", name, url: site + path, ...bio && { description: bio }, ...t.img && { image: site + t.img } } },
    }, html => html.replace('id="who">', 'id="who"><span class="avatar"></span>').replace('<h1 id="name"></h1>', () => `<h1 id="name">${esc(name)}</h1>`).replace('id="bio"></p>', () => `id="bio">${esc(bio)}</p>`));
  });

  // ponytail: one sitemap can only have 50,000 pages. Split it up once there are more
  router.get("/sitemap.xml", async (_req, res) => {
    const [{ results }, lessons] = await Promise.all([
      db.prepare("SELECT id, updated FROM programs WHERE private = 0 ORDER BY updated DESC LIMIT 49000").all<{ id: string; updated: number }>(),
      asset("/lessons.json").then(res => res.json() as Promise<string[]>), // course.lesson
    ]);
    const urls = ["/", "/community", "/help", "/learn", "/teams", "/legal", ...new Set(lessons.flatMap(at => ["/course/" + at.split(".")[0], "/course/" + at.replace(".", "/")]))].map(path => `<url><loc>${site}${path}</loc></url>`);
    for (const p of results) urls.push(`<url><loc>${site}/program/${p.id}</loc><lastmod>${new Date(p.updated).toISOString()}</lastmod></url>`);
    res.set("Cache-Control", "public, max-age=3600").type("xml").send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`);
  });
  return router;
}
