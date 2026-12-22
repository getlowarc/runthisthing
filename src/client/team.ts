// One team, at /team/name
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { card, toCard } from "./cards.ts";
import { $, avatar, esc, getMe, icon, leave, personLink } from "./page.ts";
import { saveFollow } from "./people/bond.ts";
import { findPeople } from "./people/find.ts";
import { loadPosts, openNews } from "./news/News.tsx";
import { ask, askReport, buttons, sure } from "./popup.ts";
import { goTo, onSend, send } from "./send.ts";
import { tell } from "./tell.ts";
import { again } from "./visit.ts";

export default async (swap: Swap) => {
  const name = decodeURIComponent(location.pathname.split("/")[2] ?? "");
  if (!name) await leave("/teams");
  const at = "/teams/" + encodeURIComponent(name);
  const [me, { data: t, error }, { posts, error: broke }] = await Promise.all([getMe(), api(at), loadPosts({ team: name })]);
  swap(me);
  if (tell(error)) return $("team").replaceChildren();

  const ranks: Record<string, number> = { leader: 3, captain: 2, member: 1 }, rank = ranks[t.role] ?? 0;
  const roles: Record<string, string> = { leader: "Leader", captain: "Captain" };
  // every change loads the page again, it's quicker than keeping it all in step
  const go = async (b: Element, path: string, body: object, method?: string) => { if (await send(b, () => api(at + path, body, method))) again(); };

  document.title = t.name;
  $("who").insertAdjacentHTML("afterbegin", avatar(t.name));
  $("name").textContent = t.name;
  $("bio").textContent = t.bio;
  $("bio").hidden = !t.bio;
  $("counts").textContent = `${t.members.length} ${t.members.length === 1 ? "member" : "members"} · ${t.programs.length} ${t.programs.length === 1 ? "program" : "programs"}`;
  $("do").innerHTML = t.invited ? `<button class="btn btn-main can-load" id="join"><span>Join</span></button><button class="btn btn-second can-load" id="no"><span>Decline</span></button>`
    : rank === 3 ? `<button class="btn btn-second" id="edit"><span>Edit bio</span></button><button class="btn btn-danger" id="delete"><span>${icon("trash")}Delete team</span></button>`
    : rank ? `<button class="btn btn-second" id="leave"><span>Leave</span></button>` : "";
  if (rank < 3) $("do").insertAdjacentHTML("beforeend", `<button class="btn btn-second" id="report" ${t.reported ? "disabled" : ""}><span>${t.reported ? "Reported" : "Report"}</span></button>`);
  if ($("report")) $("report").onclick = async () => {
    if (!me.name) return location.href = "/account";
    if (await askReport("team", t.name, async (reason, details) => (await api(at + "/report", { reason, details })).error)) again();
  };
  if ($("join")) $("join").onclick = () => go($("join"), "/join", {});
  if ($("no")) $("no").onclick = () => go($("no"), `/invites/${encodeURIComponent(me.name!)}`, {}, "DELETE");
  if ($("leave")) $("leave").onclick = async () => await sure(`Leave ${t.name}? Your programs come off the team too.`, "Leave", { save: async () => (await api(at + `/members/${encodeURIComponent(me.name!)}`, {}, "DELETE")).error }) && again();
  if ($("delete")) $("delete").onclick = async () => await sure(`Delete ${t.name}? You can't undo this.`, "Delete", { save: async () => (await api(at, {}, "DELETE")).error || goTo("/teams") });
  if ($("edit")) $("edit").onclick = async () => {
    if (await ask(`<label>Bio <textarea name="bio" rows="3" maxlength="200">\n${esc(t.bio)}</textarea></label>${buttons("Save")}`, { save: async get => (await api(at, { bio: get("bio") }, "PATCH")).error })) again();
  };

  $("members").innerHTML = t.members.map((m: any) => `<li>${avatar(m.nick || m.name, m.img, m.name)}
    <div>${personLink(m.name, m.nick)} ${roles[m.role] ? `<span class="badge">${roles[m.role]}</span>` : ""}</div>
    ${rank === 3 && m.role !== "leader" ? `<button class="btn btn-second can-load" data-role="${m.role === "captain" ? "member" : "captain"}" data-who="${esc(m.name)}"><span>${m.role === "captain" ? "Make member" : "Make captain"}</span></button>` : ""}
    ${rank >= 2 && rank > ranks[m.role]! ? `<button class="btn btn-second" data-remove="${esc(m.name)}"><span>Remove</span></button>` : ""}</li>`).join("");
  $("members").onclick = async (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>(".btn");
    if (b?.dataset.role) go(b, `/members/${encodeURIComponent(b.dataset.who!)}`, { role: b.dataset.role }, "PUT");
    if (b?.dataset.remove && await sure(`Remove ${b.dataset.remove} from ${t.name}?`, "Remove", { save: async () => (await api(at + `/members/${encodeURIComponent(b.dataset.remove!)}`, {}, "DELETE")).error })) again();
  };

  $("invite").hidden = rank < 2;
  const who = findPeople($("invite").querySelector("input"));
  onSend($("invite"), async () => api(at + "/invites", { name: await who() }), again);
  $("invites").innerHTML = t.invites.map((p: any) => `<li>${avatar(p.nick || p.name, p.img, p.name)}
    <div>${personLink(p.name, p.nick)} <span class="quiet">Invited</span></div>
    <button class="btn btn-second can-load" data-cancel="${esc(p.name)}"><span>Cancel</span></button></li>`).join("");
  $("invites").onclick = (e: MouseEvent) => { const b = (e.target as Element).closest<HTMLElement>(".btn"); if (b) go(b, `/invites/${encodeURIComponent(b.dataset.cancel!)}`, {}, "DELETE"); };

  const added = new Set(t.programs.map((p: any) => p.id));
  const mine = (me.programs ?? []).filter((p: any) => p.by === me.name && !p.private && !added.has(p.id));
  $("add").hidden = !rank || !mine.length;
  $("add").program.innerHTML = mine.map((p: any) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  onSend($("add"), get => api(at + "/programs/" + get("program"), {}, "PUT"), again);

  $("programs").innerHTML = t.programs.length ? t.programs.map((p: any) => card(toCard(p))).join("") : `<p class="none">No programs yet.</p>`;
  [...$("programs").children].forEach((c, i) => {
    const p = t.programs[i];
    if (!p || !(rank === 3 || p.by === me.name)) return;
    c.querySelector(".card-info").insertAdjacentHTML("beforeend", `<button class="btn btn-second can-load"><span>Take off</span></button>`);
    const b = c.querySelector(".card-info .btn");
    b.onclick = () => go(b, `/programs/${p.id}`, {}, "DELETE");
  });

  if (broke) tell(broke);
  else openNews($("posts"), {
    user: me.name, nick: me.nick, img: me.img, bonds: Object.fromEntries(posts.map(p => [p.by, p.bond!])), follow: saveFollow,
    programs: (me.programs ?? []).filter(p => !p.private).map((p: any) => ({ ...p, url: "/program/" + p.id })), start: posts, plain: true, saves: true,
  });
};
