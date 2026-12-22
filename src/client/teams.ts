// Your teams and the ones that invited you
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { $, avatar, esc, getMe, leave } from "./page.ts";
import { goTo, onSend, send } from "./send.ts";
import { tell } from "./tell.ts";
import { again } from "./visit.ts";

export default async (swap: Swap) => {
  const [me, { data, error }] = await Promise.all([getMe(), api("/teams")]);
  if (!me.name) await leave("/account?next=/teams");
  swap(me);
  onSend($("new"), async get => {
    const { error } = await api("/teams", { name: get("name"), bio: get("bio") });
    return error ? { error } : goTo("/team/" + encodeURIComponent(get("name")));
  });
  if (error) return void tell(error);
  const link = (name: string) => `<a href="/team/${encodeURIComponent(name)}">${esc(name)}</a>`;
  const roles: Record<string, string> = { leader: "Leader", captain: "Captain" };

  $("invites-box").hidden = !data.invites.length;
  $("invites").innerHTML = data.invites.map((t: any) => `<li>${avatar(t.name)}<div>${link(t.name)}${t.bio ? `<p class="quiet">${esc(t.bio)}</p>` : ""}</div>
    <button class="btn btn-main can-load" data-join="${esc(t.name)}"><span>Join</span></button><button class="btn btn-second can-load" data-no="${esc(t.name)}"><span>Decline</span></button></li>`).join("");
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
  $("teams").innerHTML = data.teams.length ? data.teams.map((t: any) => `<li>${avatar(t.name)}<div>${link(t.name)} ${roles[t.role] ? `<span class="badge">${roles[t.role]}</span>` : ""}
    <span class="quiet">${t.members} ${t.members === 1 ? "member" : "members"}</span>${t.bio ? `<p class="quiet">${esc(t.bio)}</p>` : ""}</div></li>`).join("") : `<li class="none">No teams yet.</li>`;
};
