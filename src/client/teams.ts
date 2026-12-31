// Your teams and the ones that invited you
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { $, avatar, esc, getMe, leave } from "./page.ts";
import { openTeams } from "./people/Teams.tsx";
import { ask, askInvite, buttons, joinPicks } from "./popup.ts";
import { goTo } from "./send.ts";
import { tell } from "./tell.ts";
import { again } from "./visit.ts";

export default async (swap: Swap) => {
  const [me, { data, error }] = await Promise.all([getMe(), api("/teams")]);
  if (!me.name) await leave("/account?next=/teams");
  swap(me);
  $("new").onclick = () => ask(`<h2>New Team</h2>
    <label>Name <input name="name" pattern="[A-Za-z0-9][A-Za-z0-9_\\-]{1,29}" title="2 to 30 letters, numbers, - and _" maxlength="30" autocomplete="off" required></label>
    <label>Bio <textarea name="bio" rows="3" maxlength="200"></textarea></label>${joinPicks()}${buttons("Make Team")}`, {
    fill: box => { const name = box.querySelector("input")!; name.oninput = () => { if (/\s/.test(name.value)) name.value = name.value.replace(/\s/g, "-"); }; }, // it's in the address, so no spaces
    save: async get => (await api("/teams", { name: get("name"), bio: get("bio"), open: !!get("open") })).error || goTo("/team/" + encodeURIComponent(get("name"))),
  });
  if (error) return void tell(error);
  const link = (name: string) => `<a href="/team/${encodeURIComponent(name)}">${esc(name)}</a>`;

  $("invites-box").hidden = !data.invites.length;
  $("invites").innerHTML = data.invites.map((t: any) => `<li>${avatar(t.name, t.img)}<div>${link(t.name)}${t.bio ? `<p class="quiet">${esc(t.bio)}</p>` : ""}</div>
    <button class="btn btn-main" aria-label="Answer ${esc(t.name)}" aria-haspopup="dialog" data-team="${esc(t.name)}"><span>Answer</span></button></li>`).join("");
  $("invites").onclick = async (e: MouseEvent) => {
    const team = (e.target as Element).closest<HTMLElement>("[data-team]")?.dataset.team, at = "/teams/" + encodeURIComponent(team!);
    if (!team) return;
    const said = await askInvite(`Join ${team}?`, "Join", async yes => (await (yes ? api(at + "/join", {}) : api(`${at}/invites/${encodeURIComponent(me.name!)}`, {}, "DELETE"))).error);
    if (said === "yes") await goTo("/team/" + encodeURIComponent(team));
    if (said) again();
  };
  openTeams($("teams"), data.teams);
};
