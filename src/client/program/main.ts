// One program: /program/id is its code, and /program/id/run, docs, discussion, forks, suggestions, collaboration and history are its other tabs. /program/new asks what kind to make, and /program/new/kind makes it, with its docs at /program/new/kind/docs
import type { Settings } from "../../programSettings.ts";
import { api, call } from "../account/account.ts";
import type { Swap } from "../app.ts";
import { card, cardGrid, sortHere, toCard } from "../cards.ts";
import { keyFor, readDraft } from "../editor/draft.ts";
import { isBlocks, mainKey } from "../editor/files.ts";
import { $, esc, getMe, icon, personLink, show, typeIcon, typeNames, type Me } from "../page.ts";
import { listen } from "../live.ts";
import { profileOf } from "../people/bond.ts";
import { createRunner } from "../runner.ts";
import { askReport } from "../popup.ts";
import { tell } from "../tell.ts";
import { again, change, changed, here, leavePage, onLeave, turn, untilLeave } from "../visit.ts";
import { askSettings, fork, hide, remove, rename, suggest, update } from "./manage.ts";
import { docsTab, pickTab, programTop, tabList, type Tab } from "./top.ts";

const address = (id: string, tab: Tab) => `/program/${id}${tab === "Code" ? "" : "/" + tab.toLowerCase()}`;
// if you press Back after this, the page starts over instead of showing what was already saved
const open = (id: string) => {
  window.onpageshow = e => { if (e.persisted) location.reload(); };
  location.href = address(id, "Code");
};
const links = { suggestion: (id: string) => (n: number) => address(id, "Suggestions") + "/" + n, person: profileOf, program: (id: string) => address(id, "Code"), done: again };
const to = (id: string) => ({ ...links, suggestion: links.suggestion(id) });

// so going between tabs doesn't load the whole program again, unless it changed or it's been a minute
let last: { id: string; at: number; as: number; got: ReturnType<typeof call> } | undefined;
const getProgram = (id: string) => {
  if (last?.id !== id || last.as !== changed() || Date.now() - last.at > 60000) {
    const mine = last = { id, at: Date.now(), as: changed(), got: call("/programs/" + encodeURIComponent(id)) };
    void mine.got.then(({ error }) => { if (error && last === mine) last = undefined; });
  }
  return here(last.got);
};

const setTalk = (n: number) => { document.querySelector('.program-tabs [title="Discussion"] .quiet')!.textContent = n ? " " + n : ""; };

// each one loads what it needs, then gives back what to do once box is on the page
type Draw = (p: any, me: Me) => unknown;
const screens = new Map<string, (box: HTMLElement, id: string, n?: string) => Promise<Draw | void>>([
  ["run", async box => {
    box.className = "run-area";
    return p => {
      const runner = createRunner(box.appendChild(document.createElement("section")));
      const load = (settings: Settings) => runner.load({ name: p.name, by: p.runsAt, owner: p.since, files: new Map(Object.entries(p.files)), thumb: p.img, console: settings.console });
      load(p.settings);
      addEventListener("settings", e => load((e as CustomEvent).detail), { signal: untilLeave() });
      onLeave(runner.destroy);
    };
  }],
  ["code", async (box, id) => {
    // the blocks are big, so they don't wait for the rest
    if (id === "new/blocks") void import("../editor/Blocks.tsx").catch(() => {});
    else if (!id.startsWith("new/")) void getProgram(id).then(async ({ data }) => { if (isBlocks(data.files?.[mainKey] ?? "")) await import("../editor/Blocks.tsx"); }).catch(() => {});
    const { openCodeScreen } = await here(import("../editor/main.tsx"));
    box.className = "";
    return (p, me) => openCodeScreen(box, p.name, p.files, {
      signedIn: !!me.name, paid: !!me.paid, open, onFiles: docsTab, updated: p.updated, canSave: p.canSave, settings: p.settings, ...(id.startsWith("new/") ? { kind: p.kind } : { id, by: p.runsAt, owner: p.since, thumb: p.img, banner: p.canSave && !!p.banner }),
    });
  }],
  ["docs", async (box, id, path) => {
    const { showDocs } = await here(import("../docs.ts"));
    return p => showDocs(box, p.now, address(id, "Docs") + "/", path);
  }],
  ["discussion", async (box, id) => {
    const { loadComments, openDiscussion } = await here(import("../comments/Discussion.tsx"));
    const saveTo = `/programs/${id}/comments`, { comments, error } = await loadComments(saveTo);
    return (p, me) => {
      if (error) tell(error);
      else openDiscussion(box, {
        user: me.name, nick: me.nick, img: me.img, owner: p.by, developers: p.canSave ? [me.name!] : [], canAsk: p.canSave, start: comments, saveTo,
        onCount: setTalk,
      });
    };
  }],
  ["forks", async (box, id) => {
    const { data: forks, error } = await api(`/programs/${id}/forks`);
    return p => {
      if (error) return void tell(error);
      box.innerHTML = `
        ${p.fromId ? `<p>Forked from <a href="${address(p.fromId, "Code")}">${esc(p.fromName)}</a> by ${personLink(p.fromBy, p.fromNick)}</p>` : p.isFork ? `<p class="quiet">Forked from a program that isn't here anymore</p>` : ""}
        ${forks.length ? `<div class="tabs" id="sort"></div><div id="forks"></div>` : `<p class="none">No forks yet.</p><button class="btn btn-main" id="first-fork"><span>${icon("git-fork")}Fork</span></button>`}`;
      if (forks.length) cardGrid($("sort"), $("forks"), ["Top", "Recent"], sortHere((forks as any[]).map(toCard), { Top: (a, b) => b.likes - a.likes, Recent: () => 0 }, 12));
      else $("first-fork").onclick = () => document.querySelector<HTMLElement>(".fork")!.click();
    };
  }],
  ["suggestions", async (box, id, n) => {
    if (!n) return (await here(import("./suggestions.ts"))).listSuggestions(box, id, to(id));
    const [{ openSuggestion }, { data: p, error }] = await Promise.all([here(import("./suggestion.ts")), getProgram(id)]);
    if (!error) await openSuggestion(box, p, n, to(id));
  }],
  ["collaboration", async (box, id) => {
    const [{ openDevelopers }, { data: p, error }, me] = await Promise.all([here(import("./developers.ts")), getProgram(id), getMe()]);
    if (!error) await openDevelopers(box, p, me.name, to(id));
  }],
  ["history", async (box, id, n) => {
    const [{ listVersions, openVersion }, { data: p, error }] = await Promise.all([here(import("./history.ts")), getProgram(id)]);
    const to = { version: (n: number) => address(id, "History") + "/" + n, person: profileOf, list: () => location.href = address(id, "History"), code: () => open(id) };
    if (!error) await (n ? openVersion(box, p, n, to) : listVersions(box, id, to));
  }],
]);

// programs keep the guide they started with, so change its version and date when it changes. Same rules as courses/README.md
const guides = import.meta.glob<string>("./guides/*.md", { query: "?raw", import: "default" });
const numbers = (all: Record<string, number>) => Object.fromEntries(Object.entries(all).map(([name, NUM]) => [name, { shadow: { type: "number", fields: { NUM } } }]));
const firstBlocks = JSON.stringify({ blocks: { languageVersion: 0, blocks: [{ type: "when_start", x: 40, y: 40, next: { block: { type: "draw_background", fields: { COLOR: "#ffffff" }, next: { block: { type: "draw_fill", fields: { COLOR: "#0078ff" }, next: { block: { type: "draw_ellipse", inputs: numbers({ X: 200, Y: 200, W: 150, H: 150 }) } } } } } } }] } }, null, 1);
const kinds: Record<keyof typeof typeNames, { family: string; kind?: string; files: Record<string, string> }> = {
  blocks: { family: "Visual", kind: "new blocks", files: { ".main": "main.blocks", "main.blocks": firstBlocks } },
  webpage: { family: "Web", files: { "index.html": `<!doctype html>\n<html>\n<head>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Hello!</h1>\n  <script src="script.js"></script>\n</body>\n</html>\n`, "style.css": "", "script.js": "" } },
  sql: { family: "Data", kind: "new sql", files: { ".main": "main.sql", "main.sql": "CREATE TABLE pets (\n  name TEXT,\n  kind TEXT,\n  age INTEGER\n);\n\nINSERT INTO pets VALUES\n  ('Biscuit', 'dog', 4),\n  ('Pepper', 'cat', 9),\n  ('Olive', 'cat', 2);\n\nSELECT * FROM pets;\n" } },
  pjs: { family: "Visual", kind: "new pjs", files: { ".main": "main.pjs", "main.pjs": "background(255, 255, 255);\n\nfill(0, 120, 255);\nellipse(200, 200, 150, 150);\n" } },
  p5: { family: "Visual", kind: "new p5", files: { ".main": "main.p5", "main.p5": "function setup() {\n  createCanvas(400, 400);\n}\n\nfunction draw() {\n  background(220);\n  fill(0, 120, 255);\n  circle(mouseX, mouseY, 50);\n}\n" } },
  python: { family: "Scripting", kind: "new python", files: { ".main": "main.py", "main.py": "print(\"Hello!\")\n" } },
  lua: { family: "Scripting", kind: "new lua", files: { ".main": "main.lua", "main.lua": "print(\"Hello!\")\n" } },
  ruby: { family: "Scripting", kind: "new ruby", files: { ".main": "main.rb", "main.rb": "puts \"Hello!\"\n" } },
  c: { family: "C Family", kind: "new c", files: { ".main": "main.c", "main.c": "#include <stdio.h>\n\nint main(void) {\n    printf(\"Hello!\\n\");\n    return 0;\n}\n" } },
  cpp: { family: "C Family", kind: "new cpp", files: { ".main": "main.cpp", "main.cpp": "#include <iostream>\n\nint main() {\n    std::cout << \"Hello!\" << std::endl;\n    return 0;\n}\n" } },
  csharp: { family: "C Family", kind: "new csharp", files: { ".main": "main.cs", "main.cs": "Console.WriteLine(\"Hello!\");\n" } },
  shader: { family: "Visual", kind: "new shader", files: { ".main": "main.glsl", "main.glsl": "void main() {\n    vec2 spot = gl_FragCoord.xy / size;\n\n    color = vec4(spot, 0.5 + 0.5 * sin(time), 1.0);\n}\n" } },
};
screens.set("new", async box => () => {
  box.className = "families under-tabs";
  box.innerHTML = Object.entries(Object.groupBy(Object.entries(kinds), ([, { family }]) => family)).map(([family, all]) => `<section>
    <div class="page-top"><h2>${family}</h2></div>
    <div class="cards">${all!.map(([type]) => card({ name: typeNames[type as keyof typeof typeNames], url: "/program/new/" + type, icon: typeIcon(type) })).join("")}</div>
  </section>`).join("");
});

const startNew = async (kind: string, starter?: typeof kinds.pjs) => ({
  data: { updated: 0, canSave: true, ...starter, name: "New Program", files: { ...starter?.files, ...starter && { "GUIDE.md": await guides[`./guides/${kind}.md`]!() } } }, error: "",
});

let drawn = ""; // what the top was made from
export default async (swap: Swap) => {
  const [, , id = "", asked = "", ...more] = location.pathname.replace(/^(\/program\/[^/]+)\/developers$/, "$1/collaboration").split("/"), starter = id === "new" && Object.hasOwn(kinds, asked) ? kinds[asked as keyof typeof kinds] : undefined;
  const tab = id === "new" ? starter ? more[0] === "docs" ? "docs" : "code" : "new" : asked !== "new" && screens.has(asked) ? asked : "code";
  const staying = $("top")?.dataset.id === id;
  if (staying) pickTab(tab);
  const box = document.createElement("div");
  box.id = "screen";
  box.className = "under-tabs";
  const [me, { data: p, error }, draw] = await Promise.all([getMe(), id === "new" ? startNew(asked, starter) : getProgram(id), screens.get(tab)!(box, starter ? "new/" + asked : id, (starter ? more.slice(1) : more).join("/"))]);
  if (error) {
    swap(me);
    return void tell(error);
  }
  if (staying) { leavePage(); show(me); }
  else swap(me);
  if (id === "new") {
    $("top").innerHTML = `<h1 style="margin-bottom: 12px">New Program</h1>${starter ? tabList(["Code", "Docs"], t => `/program/new/${asked}${t === "Docs" ? "/docs" : ""}`) : ""}`;
    pickTab(tab);
  }
  else {
    document.title = `${p.name} by ${p.byNick || p.by}`;
    const about = JSON.stringify({ ...p, files: Object.keys(p.files), me: me.name });
    if (!staying || about !== drawn) drawTop(p, me, tab);
    drawn = about;
    $("top").dataset.id = id;
  }
  const files = readDraft(id === "new" ? p.kind : id)?.files ?? p.files; // with what you haven't saved
  docsTab(Object.keys(files));
  $("screen").replaceWith(box);
  // so you can see someone's talking while you code
  if (id !== "new" && p.canSave && !p.private && tab !== "discussion") {
    const at = `/programs/${id}/comments`, { stop } = listen(at, async () => {
      const { data, error } = await api(at);
      if (!error) setTalk(data.filter((c: any) => !c.deleted).length);
    });
    onLeave(stop);
  }
  await draw?.({ ...p, now: files }, me);
};

function drawTop(p: any, me: Me, tab: string) {
  const id: string = p.id;
  const tabs: Tab[] = ["Code", "Run", "Docs", ...(p.private ? [] : ["Discussion" as const, "Forks" as const]), ...(p.everSuggested ? ["Suggestions" as const] : []), "Collaboration", ...(p.history ? ["History" as const] : [])];
  const onLike = async (on: boolean) => {
    if (!me.name) return void (location.href = "/account");
    return !tell((await call(`/programs/${id}/like`, {}, on ? "PUT" : "DELETE")).error);
  };
  const onPost = async () => {
    const { askPost, postTeams } = await here(import("../news/PostForm.tsx")), url = address(id, "Code");
    const programs = (me.programs ?? []).filter(o => !o.private).map((o: any) => ({ ...o, url: address(o.id, "Code") }));
    if (!programs.some((o: any) => o.id === id)) programs.unshift({ id, name: p.name, by: p.by, byNick: p.byNick, img: p.img, url });
    if (await askPost({ user: me.name!, nick: me.nick, programs, teams: await here(postTeams()), start: url, onSend: async (text, program, team) => (await api("/posts", { text, program: program?.id, team })).error })) tell("Posted.", "good");
  };
  programTop(tabs.find(t => t.toLowerCase() === tab), p.name, { by: p.by, byNick: p.byNick, from: p.fromId && { name: p.fromName, to: address(p.fromId, "Code") }, tabs, to: t => address(id, t), counts: { Discussion: p.comments, Forks: p.forks, Suggestions: p.suggestions, Collaboration: p.developers }, likes: p.likes, liked: p.liked, canSave: p.canSave, onLike, onPost, isOwner: p.isOwner, isPrivate: !!p.private, held: p.private === 2, canSuggest: p.canSave && p.fromId, behind: !!p.behind });
  let forking = -1;
  const forkIt = async () => {
    if (forking === turn()) return; // a double click would make two
    const changes = document.querySelector<HTMLElement>(".save.is-changed");
    if (changes && !p.canSave) return changes.click(); // takes your changes along
    if (!me.name) return location.href = "/account";
    forking = turn();
    const kept = dispatchEvent(new Event("beforeunload", { cancelable: true })), draft = readDraft(id); // the newest code, even if it isn't saved
    const { data, error } = changes && !kept ? { data: {}, error: "Your browser is out of space. Save first, then fork." } : await fork(id, draft && { files: draft.files, base: draft.from });
    if (tell(error)) return void (forking = -1);
    if (!p.canSave) localStorage.removeItem(keyFor(id)); // your own program keeps its unsaved changes too
    open(data.id);
  };
  for (const b of document.querySelectorAll<HTMLElement>(".fork")) b.onclick = forkIt;
  const reported = () => document.querySelectorAll<HTMLButtonElement>("#top .report").forEach(b => {
    b.disabled = true;
    b.title = b.ariaLabel = "Reported";
    if (b.firstElementChild?.tagName === "SPAN") b.firstElementChild.lastChild!.textContent = "Reported";
  });
  if (p.reported) reported();
  for (const b of document.querySelectorAll<HTMLElement>("#top .report")) b.onclick = async () => {
    if (!me.name) return location.href = "/account";
    if (await askReport("program", p.byNick || p.by, async (reason, details) => (await api(`/programs/${id}/report`, { reason, details })).error)) reported();
  };
  const unsaved = () => !!document.querySelector(".save.is-changed") || !!readDraft(id);
  for (const b of document.querySelectorAll<HTMLElement>(".suggest")) b.onclick = async () => {
    if (p.canSave && unsaved()) return tell("Save your changes first.", "caution");
    await suggest(id, p.fromName, p.suggested, sent => address(sent.program, "Suggestions") + "/" + sent.id);
  };
  $("download-files").onclick = async () => (await here(import("../zip.ts"))).download(p.name, new Map(Object.entries<string>(readDraft(id)?.files ?? (await getProgram(id)).data.files ?? p.files)));
  if ($("update")) $("update").onclick = () => unsaved() ? tell("Save your changes first.", "caution") : getProgram(id).then(({ data }) => data.files && update(data));
  for (const b of document.querySelectorAll<HTMLElement>("#top .set-up")) b.onclick = async () => {
    const saved = await askSettings(id, p.settings);
    if (saved) dispatchEvent(new CustomEvent("settings", { detail: p.settings = saved }));
  };
  if (!p.isOwner) return;
  // without loading the page again, so the editor keeps your open files and undo
  $("rename").onclick = async () => {
    const to = await rename(id, p.name);
    if (!to) return;
    change();
    $("name").textContent = p.name = to.name;
    document.title = `${p.name} by ${p.byNick || p.by}`;
  };
  if (p.private !== 2) $("hide").onclick = async () => {
    if (!p.private && !me.paid) return void (location.href = "/upgrade");
    if (unsaved()) return tell("Save your changes first.", "caution");
    if (await hide(id, p.name, !p.private)) again();
  };
  $("delete").onclick = () => remove(id, p.name);
}
