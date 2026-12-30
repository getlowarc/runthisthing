import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { findPrograms, programGrid } from "./cards.ts";
import { $, avatar, esc, getMe, icon, personLink } from "./page.ts";
import { tell } from "./tell.ts";

export default async (swap: Swap) => {
  const q = new URLSearchParams(location.search).get("q")?.trim() ?? "";
  const [me, people, first] = await Promise.all([getMe(), q ? api("/people?q=" + encodeURIComponent(q)) : undefined, q ? findPrograms("Top", 0, q) : undefined]);
  swap(me);
  $("here").innerHTML = `${icon("search")}<input type="search" name="q" placeholder="Search" aria-label="Search" value="${esc(q)}" required>`;
  if (!people || !first) return $("here").q.focus();
  document.title = q;
  const error = first.error || people.error, found = people.error ? [] : people.data, any = !first.error && first.data.programs.length;
  await programGrid(["Top", "Recent"], first, q);
  if (error) tell(error);
  $("people-box").hidden = !found.length;
  $("people").innerHTML = found.map((p: any) => p.team ? `<li>${avatar(p.name, p.img)}
    <div><a href="/team/${encodeURIComponent(p.name)}">${esc(p.name)}</a> <span class="quiet">Team</span>${p.bio ? `<p class="quiet">${esc(p.bio)}</p>` : ""}</div></li>`
    : `<li>${avatar(p.nick || p.name, p.img, p.name)}
    <div>${personLink(p.name, p.nick)}${p.bio ? `<p class="quiet">${esc(p.bio)}</p>` : ""}</div></li>`).join("");
  if (any) $("programs-top").style.display = "";
  else if (!found.length && !error) $("page").innerHTML = `<p class="none">Nothing found.</p>`;
};
