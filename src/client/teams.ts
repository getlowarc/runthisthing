// Your teams and the ones that invited you
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { $, avatar, esc, getMe, icon, leave } from "./page.ts";
import { openTeams } from "./people/Teams.tsx";
import { ask, buttons, joinPicks } from "./popup.ts";
import { goTo, send } from "./send.ts";
import { tell } from "./tell.ts";
import { again } from "./visit.ts";

export default async (swap: Swap) => {
  const [me, { data, error }] = await Promise.all([getMe(), api("/teams")]);
  if (!me.name) await leave("/account?next=/teams");
  swap(me);
  $("new").onclick = () => ask(`<h2>New team</h2>
    <label>Name <input name="name" pattern="[A-Za-z0-9][A-Za-z0-9_\\-]{1,29}" title="2 to 30 letters, numbers, - and _" maxlength="30" autocomplete="off" required></label>
    <label>Bio <textarea name="bio" rows="3" maxlength="200"></textarea></label>${joinPicks()}${buttons("Make team")}`, {
    fill: box => { const name = box.querySelector("input")!; name.oninput = () => { if (/\s/.test(name.value)) name.value = name.value.replace(/\s/g, "-"); }; }, // it's in the address, so no spaces
    save: async get => (await api("/teams", { name: get("name"), bio: get("bio"), open: !!get("open") })).error || goTo("/team/" + encodeURIComponent(get("name"))),
  });
  if (error) return void tell(error);
  const link = (name: string) => `<a href="/team/${encodeURIComponent(name)}">${esc(name)}</a>`;

  $("invites-box").hidden = !data.invites.length;
  $("invites").innerHTML = data.invites.map((t: any) => `<li>${avatar(t.name, t.img)}<div>${link(t.name)}${t.bio ? `<p class="quiet">${esc(t.bio)}</p>` : ""}</div>
    <button class="btn btn-main can-load" aria-label="Join ${esc(t.name)}" data-join="${esc(t.name)}"><span>${icon("check")}<span class="word">Join</span></span></button><button class="btn btn-second can-load" aria-label="Decline ${esc(t.name)}" data-no="${esc(t.name)}"><span>${icon("x")}<span class="word">Decline</span></span></button></li>`).join("");
  $("invites").onclick = async (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>(".btn");
    if (!b) return;
    const { join, no } = b.dataset;
    if (await send(b, async () => {
      if (no) return api(`/teams/${encodeURIComponent(no)}/invites/${encodeURIComponent(me.name!)}`, {}, "DELETE");
      const { error } = await api(`/teams/${encodeURIComponent(join!)}/join`, {});
      return error ? { error } : goTo("/team/" + encodeURIComponent(join!));
    })) again();
  };
  openTeams($("teams"), data.teams);
};
