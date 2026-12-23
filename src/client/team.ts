// One team, at /team/name
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { card, toCard } from "./cards.ts";
import { openMenu, type Item } from "./menu.ts";
import { $, avatar, esc, getMe, handle, icon, leave, personLink, typeIcon } from "./page.ts";
import { saveFollow } from "./people/bond.ts";
import { loadPosts, openNews } from "./news/News.tsx";
import { pickSome } from "./pick.ts";
import { ask, askReport, buttons, imagePicks, joinPicks, programOf, sure } from "./popup.ts";
import { goTo, send } from "./send.ts";
import { copyLink, tell } from "./tell.ts";
import { again, untilLeave } from "./visit.ts";

const tabs = ["programs", "posts", "members"];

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
  const dots = (b: HTMLElement, items: Item[]) => openMenu(b as HTMLButtonElement, items);
  const member = (who: string) => `/members/${encodeURIComponent(who)}`;
  const mine = (me.programs ?? []).filter((p: any) => p.by === me.name && !p.private);

  document.title = t.name;
  $("who").insertAdjacentHTML("afterbegin", avatar(t.name, t.img));
  if (t.banner) {
    $("top").classList.add("has-banner");
    $("top").insertAdjacentHTML("afterbegin", `<img class="profile-banner" src="${esc(t.banner)}" alt="">`);
  }
  $("name").textContent = t.name;
  $("bio").textContent = t.bio;
  $("bio").hidden = !t.bio;
  const made = new Date(t.created), many = (n: number, word: string) => `<b>${n}</b> ${word}${n === 1 ? "" : "s"}`;
  $("counts").innerHTML = `<span>${t.open ? "Open" : "Private"}</span><span>${many(t.members.length, "member")}</span><span>${many(t.programs.length, "program")}</span>
    <span title="${made.toLocaleDateString()}">Made ${made.toLocaleDateString("en", { month: "long", year: "numeric" })}</span>`;

  // small screens only show the icon
  const button = (word: string, symbol: string, more: string, kind = "btn-second") => `<button class="btn ${kind} can-load" aria-label="${word}" title="${word}" ${more}><span>${icon(symbol)}<span class="word">${word}</span></span></button>`;
  $("do").insertAdjacentHTML("afterbegin", rank === 3 ? button("Edit", "pencil", `id="edit"`) : rank ? ""
    : t.invited ? button("Join", "check", `id="join"`, "btn-main") + button("Decline", "x", `id="no"`)
    : t.asked && !t.open ? button("Cancel request", "x", `id="undo"`)
    : button(t.open ? "Join" : "Ask to join", "user-plus", `id="join"`, "btn-main"));
  $("options").onclick = () => {
    const items: Item[] = [["Copy link", () => copyLink(location.href.split("#")[0]!)]];
    if (rank && rank < 3) items.push(["Leave", async () => await sure(`Leave ${t.name}? Your programs come off the team too.`, "Leave", { save: async () => (await api(at + member(me.name!), {}, "DELETE")).error }) && again()]);
    if (rank < 3 && !t.reported) items.push(["Report", async () => {
      if (!me.name) return location.href = "/account";
      if (await askReport("team", t.name, async (reason, details) => (await api(at + "/report", { reason, details })).error)) { t.reported = true; tell("Reported.", "good"); }
    }]);
    if (rank === 3) items.push(["Delete team", () => sure(`Delete ${t.name}? You can't undo this.`, "Delete", { save: async () => (await api(at, {}, "DELETE")).error || goTo("/teams") })]);
    dots($("options"), items);
  };
  if ($("join")) $("join").onclick = () => me.name ? go($("join"), "/join", {}) : location.href = "/account";
  if ($("undo")) $("undo").onclick = () => go($("undo"), `/requests/${encodeURIComponent(me.name!)}`, {}, "DELETE");
  if ($("no")) $("no").onclick = () => go($("no"), `/invites/${encodeURIComponent(me.name!)}`, {}, "DELETE");
  if ($("edit")) $("edit").onclick = async () => {
    if (await ask(`<h2>Edit your team</h2>${imagePicks([...t.programs, ...mine], t)}
      <label>Bio <textarea name="bio" rows="3" maxlength="200">\n${esc(t.bio)}</textarea></label>${joinPicks(!!t.open)}${buttons("Save")}`, {
      wide: true,
      save: async get => (await api(at, { bio: get("bio"), open: !!get("open"), picture: programOf(get("img")), banner: programOf(get("banner")) }, "PATCH")).error,
    })) again();
  };

  const added = new Set(t.programs.map((p: any) => p.id)), toAdd = mine.filter((p: any) => !added.has(p.id));
  const show = () => {
    const tab = tabs.find(t => location.hash === "#" + t) ?? "programs";
    for (const a of $("tabs").children) a.ariaCurrent = a.hash === "#" + tab ? "page" : null;
    for (const s of document.querySelectorAll<HTMLElement>("[data-tab]")) s.hidden = s.dataset.tab !== tab;
    $("invite").hidden = tab !== "members" || rank < 2;
    $("add").hidden = tab !== "programs" || !rank || !toAdd.length;
  };
  show();
  addEventListener("hashchange", show, { signal: untilLeave() });

  $("member-list").innerHTML = t.members.map((m: any, i: number) => `<li>${avatar(m.nick || m.name, m.img, m.name)}
    <div>${personLink(m.name, m.nick)} ${roles[m.role] ? `<span class="badge">${roles[m.role]}</span>` : ""}</div>
    ${rank >= 2 && rank > ranks[m.role]! ? `<button class="btn btn-icon" data-member="${i}" aria-label="Options for ${esc(m.nick || m.name)}" aria-haspopup="menu">${icon("dots")}</button>` : ""}</li>`).join("");
  $("member-list").onclick = (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-member]"), m = b && t.members[b.dataset.member!];
    if (!m) return;
    const items: Item[] = [["Remove", async () => await sure(`Remove ${m.nick || m.name} from ${t.name}?`, "Remove", { save: async () => (await api(at + member(m.name), {}, "DELETE")).error }) && again()]];
    if (rank === 3) items.unshift([m.role === "captain" ? "Make member" : "Make captain", () => go(b, member(m.name), { role: m.role === "captain" ? "member" : "captain" }, "PUT")]);
    dots(b, items);
  };

  const waiting = (list: any[], word: string, buttons: (name: string) => string) => list.map(p => `<li>${avatar(p.nick || p.name, p.img, p.name)}
    <div>${personLink(p.name, p.nick)} <span class="quiet">${word}</span></div>${buttons(esc(p.name))}</li>`).join("");
  $("asking").hidden = !t.requests.length;
  $("ask-list").innerHTML = waiting(t.requests, "", name => button("Accept", "check", `data-yes="${name}"`, "btn-main") + button("Deny", "x", `data-deny="${name}"`));
  $("ask-list").onclick = (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>(".btn");
    if (b) go(b, `/requests/${encodeURIComponent(b.dataset.yes ?? b.dataset.deny!)}`, {}, b.dataset.yes ? "POST" : "DELETE");
  };
  $("invite-list").innerHTML = waiting(t.invites, "Invited", name => button("Cancel", "x", `data-cancel="${name}"`));
  $("invite-list").onclick = (e: MouseEvent) => { const b = (e.target as Element).closest<HTMLElement>("[data-cancel]"); if (b) go(b, `/invites/${encodeURIComponent(b.dataset.cancel!)}`, {}, "DELETE"); };

  $("add").onclick = async () => {
    if (await pickSome<any>({
      title: "Add programs", search: "Find a program", word: "Add", kind: "cards", none: "No programs.",
      find: q => new Map(toAdd.filter((p: any) => p.name.toLowerCase().includes(q.toLowerCase())).map((p: any) => [p.id, p])),
      draw: (p, picked) => card({ name: p.name, url: "", icon: typeIcon(p.type), img: p.img, picked }),
      save: async ids => (await api(at + "/programs", { ids })).error,
    })) again();
  };

  const taken = new Set([...t.members, ...t.invites].map((p: any) => p.name));
  let known: Promise<any[]> | undefined; // people you know, until you type something
  const friends = async () => {
    const { data } = await api("/people/" + encodeURIComponent(me.name!));
    const near = new Set(data?.lists.friends);
    return (data?.people ?? []).sort((a: any, b: any) => +near.has(b.name) - +near.has(a.name));
  };
  $("invite").onclick = async () => {
    if (await pickSome<any>({
      title: "Invite people", search: "Username or nickname", word: "Invite", kind: "people", none: "Nobody found.",
      find: async q => {
        const found = q ? (await api("/people?invite&q=" + encodeURIComponent(q))).data ?? [] : await (known ??= friends());
        return new Map(found.filter((p: any) => !taken.has(p.name)).slice(0, 30).map((p: any) => [p.name, p]));
      },
      draw: (p, picked) => `<button type="button" class="pick-person" aria-pressed="${picked}"><span class="pick-dot"></span>${avatar(p.nick || p.name, p.img)}<span class="cut">${esc(p.nick || p.name)}</span>${handle(p.name, p.nick)}</button>`,
      save: async names => (await api(at + "/invites", { names })).error,
    })) again();
  };

  $("program-list").innerHTML = t.programs.map((p: any) => card(toCard(p))).join("") || `<p class="none">No programs yet.</p>`;
  t.programs.forEach((p: any, i: number) => {
    if (rank < 3 && p.by !== me.name) return;
    $("program-list").children[i].insertAdjacentHTML("beforeend", `<button class="btn btn-icon card-dots" data-program="${p.id}" aria-label="Options for ${esc(p.name)}" aria-haspopup="menu">${icon("dots")}</button>`);
  });
  $("program-list").onclick = (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-program]");
    if (b) dots(b, [["Take off the team", () => go(b, `/programs/${b.dataset.program}`, {}, "DELETE")]]);
  };

  if (broke) tell(broke);
  else openNews($("post-list"), {
    user: me.name, nick: me.nick, img: me.img, bonds: Object.fromEntries(posts.map(p => [p.by, p.bond!])), follow: saveFollow,
    programs: (me.programs ?? []).filter(p => !p.private).map((p: any) => ({ ...p, url: "/program/" + p.id })), start: posts, plain: true, saves: true,
  });
};
