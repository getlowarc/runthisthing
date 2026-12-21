// One team, at /team/name
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { card, toCard } from "./cards.ts";
import { $, avatar, esc, getMe, icon, leave, personLink } from "./page.ts";
import { saveFollow } from "./people/bond.ts";
import { findPeople } from "./people/find.ts";
import { loadPosts, openNews } from "./news/News.tsx";
import { ask, buttons } from "./program/parts.ts";
import { again, here } from "./visit.ts";

export default async (swap: Swap) => {
  const name = decodeURIComponent(location.pathname.split("/")[2] ?? "");
  if (!name) await leave("/teams");
  const at = "/teams/" + encodeURIComponent(name);
  const [me, { data: t, error }, { posts, error: broke }] = await Promise.all([getMe(), api(at), loadPosts({ team: name })]);
  swap(me);
  const problem = document.querySelector("main [role=alert]")!;
  if (error) return void ($("team").innerHTML = `<p>${esc(error)}</p>`);

  const ranks: Record<string, number> = { leader: 3, captain: 2, member: 1 }, rank = ranks[t.role] ?? 0;
  const roles: Record<string, string> = { leader: "Leader", captain: "Captain" };
  const sure = (text: string, word: string) => {
    $("sure-text").textContent = text;
    $("sure-do").textContent = word;
    $("sure").returnValue = "";
    $("sure").showModal();
    return new Promise<boolean>(done => $("sure").onclose = () => done($("sure").returnValue === "yes"));
  };
  // every change loads the page again, it's quicker than keeping it all in step
  const go = async (path: string, body: object, method?: string) => {
    const { error } = await api(at + path, body, method);
    if (error) problem.textContent = error;
    else again();
    return !error;
  };

  document.title = t.name;
  $("letter").textContent = t.name[0].toUpperCase();
  $("name").textContent = t.name;
  $("bio").textContent = t.bio;
  $("bio").hidden = !t.bio;
  $("counts").textContent = `${t.members.length} ${t.members.length === 1 ? "member" : "members"} · ${t.programs.length} ${t.programs.length === 1 ? "program" : "programs"}`;
  $("do").innerHTML = t.invited ? `<button class="btn btn-main" id="join"><span>Join</span></button><button class="btn btn-second" id="no"><span>Decline</span></button>`
    : rank === 3 ? `<button class="btn btn-second" id="edit"><span>Edit bio</span></button><button class="btn btn-danger" id="delete"><span>${icon("trash")}Delete team</span></button>`
    : rank ? `<button class="btn btn-second" id="leave"><span>Leave</span></button>` : "";
  if (rank < 3) $("do").insertAdjacentHTML("beforeend", `<button class="btn btn-second" id="report" ${t.reported ? "disabled" : ""}><span>${t.reported ? "Reported" : "Report"}</span></button>`);
  if ($("report")) $("report").onclick = async () => {
    if (!me.name) return location.href = "/account";
    const { askReport } = await here(import("./comments/parts.tsx"));
    askReport("team", t.name, (reason, details) => go("/report", { reason, details }));
  };
  if ($("join")) $("join").onclick = () => go("/join", {});
  if ($("no")) $("no").onclick = () => go(`/invites/${encodeURIComponent(me.name!)}`, {}, "DELETE");
  if ($("leave")) $("leave").onclick = async () => await sure(`Leave ${t.name}? Your programs come off the team too.`, "Leave") && go(`/members/${encodeURIComponent(me.name!)}`, {}, "DELETE");
  if ($("delete")) $("delete").onclick = async () => await sure(`Delete ${t.name}? You can't undo this.`, "Delete") && await go("", {}, "DELETE") && (location.href = "/teams");
  if ($("edit")) $("edit").onclick = async () => {
    const box = await ask(`<label>Bio <textarea name="bio" rows="3" maxlength="200"></textarea></label>${buttons("Save", "btn-main")}`, box => box.querySelector("textarea")!.value = t.bio);
    if (box) go("", { bio: box.querySelector("textarea")!.value }, "PATCH");
  };

  $("members").innerHTML = t.members.map((m: any) => `<li>${avatar(m.nick || m.name, m.img, m.name)}
    <div>${personLink(m.name, m.nick)} ${roles[m.role] ? `<span class="badge">${roles[m.role]}</span>` : ""}</div>
    ${rank === 3 && m.role !== "leader" ? `<button class="btn btn-second" data-role="${m.role === "captain" ? "member" : "captain"}" data-who="${esc(m.name)}"><span>${m.role === "captain" ? "Make member" : "Make captain"}</span></button>` : ""}
    ${rank >= 2 && rank > ranks[m.role]! ? `<button class="btn btn-second" data-remove="${esc(m.name)}"><span>Remove</span></button>` : ""}</li>`).join("");
  $("members").onclick = async (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>(".btn");
    if (b?.dataset.role) go(`/members/${encodeURIComponent(b.dataset.who!)}`, { role: b.dataset.role }, "PUT");
    if (b?.dataset.remove && await sure(`Remove ${b.dataset.remove} from ${t.name}?`, "Remove")) go(`/members/${encodeURIComponent(b.dataset.remove)}`, {}, "DELETE");
  };

  $("invite").hidden = rank < 2;
  const who = findPeople($("invite").querySelector("input"));
  $("invite").onsubmit = async (e: SubmitEvent) => { e.preventDefault(); go("/invites", { name: await who() }); };
  $("invites").innerHTML = t.invites.map((p: any) => `<li>${avatar(p.nick || p.name, p.img, p.name)}
    <div>${personLink(p.name, p.nick)} <span class="quiet">Invited</span></div>
    <button class="btn btn-second" data-cancel="${esc(p.name)}"><span>Cancel</span></button></li>`).join("");
  $("invites").onclick = (e: MouseEvent) => { const n = (e.target as Element).closest<HTMLElement>(".btn")?.dataset.cancel; if (n) go(`/invites/${encodeURIComponent(n)}`, {}, "DELETE"); };

  const added = new Set(t.programs.map((p: any) => p.id));
  const mine = (me.programs ?? []).filter((p: any) => p.by === me.name && !added.has(p.id));
  $("add").hidden = !rank || !mine.length;
  $("add").program.innerHTML = mine.map((p: any) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  $("add").onsubmit = (e: SubmitEvent) => { e.preventDefault(); go(`/programs/${$("add").program.value}`, {}, "PUT"); };

  $("programs").innerHTML = t.programs.length ? t.programs.map((p: any) => card(toCard(p))).join("") : `<p class="quiet">No programs yet.</p>`;
  [...$("programs").children].forEach((c, i) => {
    const p = t.programs[i];
    if (!p || !(rank === 3 || p.by === me.name)) return;
    c.querySelector(".card-info").insertAdjacentHTML("beforeend", `<button class="btn btn-second"><span>Take off</span></button>`);
    c.querySelector(".card-info .btn").onclick = () => go(`/programs/${p.id}`, {}, "DELETE");
  });

  if (broke) $("posts").textContent = broke;
  else openNews($("posts"), {
    user: me.name, nick: me.nick, img: me.img, bonds: Object.fromEntries(posts.map(p => [p.by, p.bond!])), follow: saveFollow,
    programs: (me.programs ?? []).map((p: any) => ({ ...p, url: "/program/" + p.id })), start: posts, plain: true, saves: true,
  });
};
