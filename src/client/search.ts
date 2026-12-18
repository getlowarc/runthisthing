import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { findPrograms, programGrid } from "./cards.ts";
import { $, avatar, esc, getMe, icon, personLink } from "./page.ts";

export default async (swap: Swap) => {
  const q = new URLSearchParams(location.search).get("q")?.trim() ?? "";
  const [me, people, first] = await Promise.all([getMe(), q ? api("/people?q=" + encodeURIComponent(q)) : undefined, q ? findPrograms("Top", 0, q) : undefined]);
  swap(me);
  $("here").innerHTML = `${icon("search")}<input type="search" name="q" placeholder="Search" aria-label="Search" value="${esc(q)}" required>`;
  if (!people || !first) return $("here").q.focus();
  document.title = `${q} - RunThisThing`;
  const error = first.error || people.error, found = people.error ? [] : people.data, any = !first.error && first.data.programs.length;
  await programGrid(["Top", "Recent"], first, q);
  document.querySelector("main [role=alert]")!.textContent = error;
  $("people-box").hidden = !found.length;
  $("people").innerHTML = found.map((p: any) => `<li>${avatar(p.nick || p.name, p.img)}
    <div>${personLink(p.name, p.nick)}${p.bio ? `<p class="quiet">${esc(p.bio)}</p>` : ""}</div></li>`).join("");
  if (any) $("programs-top").style.display = "";
  else if (!found.length && !error) $("page").innerHTML = `<p class="quiet">Nothing found.</p>`;
};
