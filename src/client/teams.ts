// Your teams and the ones that invited you
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { $, esc, getMe, leave } from "./page.ts";
import { again } from "./visit.ts";

export default async (swap: Swap) => {
  const [me, { data, error }] = await Promise.all([getMe(), api("/teams")]);
  if (!me.name) await leave("/account?next=/teams");
  swap(me);
  if (error) return void ($("problem").textContent = error);
  const letter = (name: string) => `<span class="avatar" aria-hidden="true">${esc(name[0]!.toUpperCase())}</span>`;
  const link = (name: string) => `<a href="/team?${encodeURIComponent(name)}">${esc(name)}</a>`;
  const roles: Record<string, string> = { leader: "Leader", captain: "Captain" };

  $("invites-box").hidden = !data.invites.length;
  $("invites").innerHTML = data.invites.map((t: any) => `<li>${letter(t.name)}<div>${link(t.name)}${t.bio ? `<p class="quiet">${esc(t.bio)}</p>` : ""}</div>
    <button class="btn btn-main" data-join="${esc(t.name)}"><span>Join</span></button><button class="btn btn-second" data-no="${esc(t.name)}"><span>Decline</span></button></li>`).join("");
  $("invites").onclick = async (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>(".btn");
    if (!b) return;
    const { error } = b.dataset.join
      ? await api(`/teams/${encodeURIComponent(b.dataset.join)}/join`, {})
      : await api(`/teams/${encodeURIComponent(b.dataset.no!)}/invites/${encodeURIComponent(me.name!)}`, {}, "DELETE");
    $("problem").textContent = error;
    if (error) return;
    if (b.dataset.join) location.href = `/team?${encodeURIComponent(b.dataset.join)}`;
    else again();
  };
  $("teams").innerHTML = data.teams.length ? data.teams.map((t: any) => `<li>${letter(t.name)}<div>${link(t.name)} ${roles[t.role] ? `<span class="badge">${roles[t.role]}</span>` : ""}
    <span class="quiet">${t.members} ${t.members === 1 ? "member" : "members"}</span>${t.bio ? `<p class="quiet">${esc(t.bio)}</p>` : ""}</div></li>`).join("") : `<li class="quiet">No teams yet.</li>`;

  $("new").onsubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    const b = $("new").querySelector(".btn"), get = new FormData($("new")), name = String(get.get("name"));
    if (b.classList.contains("is-loading")) return;
    b.classList.add("is-loading");
    const { error } = await api("/teams", { name, bio: get.get("bio") });
    b.classList.remove("is-loading");
    $("new").querySelector("[role=alert]").textContent = error;
    if (!error) location.href = `/team?${encodeURIComponent(name)}`;
  };
};
