// One program: ?id runs it, ?id&code, &docs, &discussion, &forks, &suggestions and &developers are its other tabs. ?new makes one
import { api } from "../account/account.ts";
import { cardGrid, sortHere, toCard } from "../cards.ts";
import type { Saved } from "../editor/saving.tsx";
import { $, esc, icon, personLink, show } from "../page.ts";
import { profileOf } from "../people/bond.ts";
import { tell } from "../tell.ts";
import { fork, remove, rename, suggest } from "./manage.ts";
import { programTop, type Tab } from "./top.ts";

const [id = "", tab = "run", n] = location.search.slice(1).split("&");
const { data: me } = await api("/me");
show(me);
const address = (id: string, tab: Tab) => `/program?${id}${tab === "Run" ? "" : "&" + tab.toLowerCase()}`;
// if you press Back after this, the page starts over instead of showing what was already saved
const open = (id: string) => {
  window.onpageshow = e => { if (e.persisted) location.reload(); };
  location.href = address(id, "Code");
};
const code = async (name: string, files: Record<string, string>, saved: Pick<Saved, "updated" | "canSave"> & Partial<Saved>) => (await import("../editor/main.tsx")).openCodeScreen($("screen"), name, files, {
  signedIn: !!me.name, signUp: "/account", open, ...saved,
});

if (id === "new") {
  $("top").innerHTML = `<h1 style="margin-bottom: 12px">New program</h1>`;
  await code("New program", { "index.html": `<!doctype html>\n<html>\n<head>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Hello!</h1>\n  <script src="script.js"></script>\n</body>\n</html>\n`, "style.css": "", "script.js": "" }, { updated: 0, canSave: true });
} else {
  const { data: p, error } = await api("/programs/" + encodeURIComponent(id));
  if (error) $("screen").textContent = error;
  else {
    document.title = p.name + " - RunThisThing";
    const tabs: Tab[] = ["Run", "Code", ...(Object.keys(p.files).some(f => /\.md$/i.test(f)) ? ["Docs" as const] : []), "Discussion", "Forks", ...(p.everSuggested ? ["Suggestions" as const] : []), "Developers"];
    const onLike = async (on: boolean) => {
      if (!me.name) return void (location.href = "/account");
      return !tell((await api(`/programs/${id}/like`, {}, on ? "PUT" : "DELETE")).error);
    };
    programTop(tabs.find(t => t.toLowerCase() === tab), p.name, { by: p.by, byNick: p.byNick, tabs, to: t => address(id, t), counts: { Discussion: p.comments, Forks: p.forks, Suggestions: p.suggestions, Developers: p.developers }, likes: p.likes, liked: p.liked, canSave: p.canSave, onLike, isOwner: p.isOwner, canSuggest: p.canSave && p.fromId });
    let forking = false;
    const forkIt = async () => {
      if (forking) return; // a double click would make two
      const changed = !p.canSave && document.querySelector<HTMLElement>(".save:enabled");
      if (changed) return changed.click(); // takes your changes along
      if (!me.name) return location.href = "/account";
      forking = true;
      const { data, error } = await fork(id);
      if (tell(error)) forking = false;
      else open(data.id);
    };
    for (const b of document.querySelectorAll<HTMLElement>(".fork")) b.onclick = forkIt;
    const reported = () => document.querySelectorAll<HTMLButtonElement>(".report").forEach(b => {
      b.disabled = true;
      b.title = b.ariaLabel = "Reported";
      if (b.firstElementChild?.tagName === "SPAN") b.firstElementChild.lastChild!.textContent = "Reported";
    });
    if (p.reported) reported();
    for (const b of document.querySelectorAll<HTMLElement>(".report")) b.onclick = async () => {
      if (!me.name) return location.href = "/account";
      const { askReport } = await import("../comments/parts.tsx");
      askReport("program", p.byNick || p.by, async (reason, details) => { if (!tell((await api(`/programs/${id}/report`, { reason, details })).error)) reported(); });
    };
    for (const b of document.querySelectorAll<HTMLElement>(".suggest")) b.onclick = async () => {
      if (p.canSave && document.querySelector(".save:enabled")) return tell("Save your changes first.");
      const done = await suggest(id, p.fromName, p.suggested);
      if (done && !tell(done.error)) location.href = address(done.data.program, "Suggestions") + "&" + done.data.id;
    };
    if (p.isOwner) {
      $("rename").onclick = async () => {
        const done = await rename(id, p.name);
        if (done && !tell(done.error)) location.reload();
      };
      $("delete").onclick = async () => {
        const done = await remove(id, p.name);
        if (done && !tell(done.error)) location.href = "/profile";
      };
    }

    const to = { suggestion: (n: number) => address(id, "Suggestions") + "&" + n, person: profileOf, program: (id: string) => address(id, "Run"), done: () => location.reload() };
    if (tab === "code") await code(p.name, p.files, { id, by: p.by, owner: p.since, updated: p.updated, canSave: p.canSave, thumb: p.img });
    else if (tab === "docs") {
      $("screen").className = "under-tabs";
      const { showDocs } = await import("../docs.ts");
      showDocs($("screen"), p.files);
    } else if (tab === "discussion") {
      const { loadComments, openDiscussion } = await import("../comments/Discussion.tsx");
      const saveTo = `/programs/${id}/comments`, { comments, error } = await loadComments(saveTo);
      $("screen").className = "under-tabs";
      if (error) $("screen").textContent = error;
      else openDiscussion($("screen"), {
        user: me.name, nick: me.nick, img: me.img, owner: p.by, developers: p.canSave ? [me.name] : [], start: comments, saveTo,
        onCount: n => { document.querySelector(".program-tabs [aria-current] .quiet")!.textContent = n ? " " + n : ""; },
      });
    } else if (tab === "forks") {
      const { data: forks } = await api(`/programs/${id}/forks`);
      $("screen").className = "under-tabs";
      $("screen").innerHTML = `
        ${p.fromId ? `<p>Forked from <a href="${address(p.fromId, "Run")}">${esc(p.fromName)}</a> by ${personLink(p.fromBy, p.fromNick)}</p>` : p.isFork ? `<p class="quiet">Forked from a program that was deleted</p>` : ""}
        ${forks.length ? `<div class="tabs" id="sort"></div><div id="forks"></div>` : `<p class="quiet">No forks yet.</p><button class="btn btn-main" id="first-fork"><span>${icon("git-fork")}Fork</span></button>`}`;
      if (forks.length) cardGrid($("sort"), $("forks"), ["Top", "Recent"], sortHere(forks.map(toCard), { Top: (a, b) => b[2] - a[2], Recent: () => 0 }, 12));
      else $("first-fork").onclick = forkIt;
    } else if (tab === "suggestions") {
      const { listSuggestions, openSuggestion } = await import("./suggestions.ts");
      $("screen").className = "under-tabs";
      await (n ? openSuggestion($("screen"), p, n, to) : listSuggestions($("screen"), id, to));
    } else if (tab === "developers") {
      $("screen").className = "under-tabs";
      const { openDevelopers } = await import("./developers.ts");
      await openDevelopers($("screen"), p, me.name, to);
    } else {
      const { createRunner } = await import("../runner.ts");
      $("screen").className = "run-area";
      createRunner($("screen").appendChild(document.createElement("section"))).load({ name: p.name, by: p.by, owner: p.since, files: new Map(Object.entries(p.files)), thumb: p.img });
    }
  }
}
