// One team, at /team/name
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { card, cardMenu, toCard } from "./cards.ts";
import { openMenu, type Item } from "./menu.ts";
import { $, avatar, esc, getMe, icon, leave, personLink } from "./page.ts";
import { saveFollow } from "./people/bond.ts";
import { loadPosts, openNews } from "./news/News.tsx";
import { askPost } from "./news/PostForm.tsx";
import { pickImages, pickPeople, pickPrograms, programOf } from "./pick.ts";
import { ask, askInvite, askReport, buttons, joinPicks, sure } from "./popup.ts";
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
  $("who").querySelector(".avatar")?.remove(); // an empty one, from pages.ts
  $("who").insertAdjacentHTML("afterbegin", avatar(t.name, t.img));
  if (t.banner) $("top").insertAdjacentHTML("afterbegin", `<img class="profile-banner" src="${esc(t.banner)}" alt="">`);
  $("name").textContent = t.name;
  $("bio").textContent = t.bio;
  $("bio").hidden = !t.bio;
  const made = new Date(t.created), many = (n: number, word: string) => `<b>${n}</b> ${word}${n === 1 ? "" : "s"}`;
  $("counts").innerHTML = `<span>${t.open ? "Open" : "Private"}</span><span>${many(t.members.length, "member")}</span><span>${many(t.programs.length, "program")}</span><span>${many(t.followers, "follower")}</span>
    <span title="${made.toLocaleDateString()}">Made ${made.toLocaleDateString("en", { month: "long", year: "numeric" })}</span>`;

  // small screens only show the icon
  const button = (word: string, symbol: string, more: string, kind = "btn-second") => `<button class="btn ${kind} can-load" aria-label="${word}" title="${word}" ${more}><span>${icon(symbol)}<span class="word">${word}</span></span></button>`;
  const follow = rank && !t.following ? "" : `<button class="btn btn-second can-load" id="follow"><span>${t.following ? "Unfollow" : "Follow"}</span></button>`;
  $("do").insertAdjacentHTML("afterbegin", follow + (rank === 3 ? button("Edit", "pencil", `id="edit"`) : t.invited ? `<button class="btn btn-main" id="answer" aria-haspopup="dialog"><span>Answer</span></button>` : rank ? ""
    : t.asked && !t.open ? button("Cancel Request", "x", `id="undo"`)
    : button(t.open ? "Join" : "Ask to Join", "user-plus", `id="join"`, "btn-main")));
  $("options").onclick = () => {
    const items: Item[] = [["Copy Link", () => copyLink(location.href.split("#")[0]!)]];
    if (rank && rank < 3) items.push(["Leave", async () => await sure(`Leave ${t.name}? Your programs come off the team too.`, "Leave", { save: async () => (await api(at + member(me.name!), {}, "DELETE")).error }) && again()]);
    if (rank < 3 && !t.reported) items.push(["Report", async () => {
      if (!me.name) return location.href = "/account";
      if (await askReport("team", t.name, async (reason, details) => (await api(at + "/report", { reason, details })).error)) { t.reported = true; tell("Reported.", "good"); }
    }]);
    if (rank === 3) items.push(["Delete Team", () => sure(`Delete ${t.name}? You can't undo this.`, "Delete", { save: async () => (await api(at, {}, "DELETE")).error || goTo("/teams") })]);
    dots($("options"), items);
  };
  if ($("join")) $("join").onclick = () => me.name ? go($("join"), "/join", {}) : location.href = "/account";
  if ($("follow")) $("follow").onclick = () => me.name ? go($("follow"), "/follow", {}, t.following ? "DELETE" : "PUT") : location.href = "/account";
  if ($("undo")) $("undo").onclick = async () => await sure(`Cancel your request to join ${t.name}?`, "Cancel Request", { no: "Keep It", save: async () => (await api(`${at}/requests/${encodeURIComponent(me.name!)}`, {}, "DELETE")).error }) && again();
  if ($("answer")) $("answer").onclick = async () => {
    if (await askInvite(rank ? `Become the leader of ${t.name}?` : `Join ${t.name}?`, rank ? "Accept" : "Join",
      async yes => (await (yes ? api(at + "/join", {}) : api(`${at}/invites/${encodeURIComponent(me.name!)}`, {}, "DELETE"))).error)) again();
  };
  if ($("edit")) $("edit").onclick = async () => {
    const images = pickImages(t.programs, t);
    if (await ask(`<h2>Edit Your Team</h2>${images.html}
      <label>Bio <textarea name="bio" rows="3" maxlength="200">\n${esc(t.bio)}</textarea></label>${joinPicks(!!t.open)}${buttons("Save")}`, {
      wide: true, fill: images.fill,
      save: async get => {
        const { error } = await api(at, { bio: get("bio"), open: !!get("open"), picture: programOf(get("img")), banner: programOf(get("banner")) }, "PATCH");
        if (!error && get("banner") !== (t.banner ?? "")) await import("./program/banner.ts").then(m => m.sharpen(get("banner"), t.banner)).catch(() => {});
        return error;
      },
    })) again();
  };

  const added = new Set(t.programs.map((p: any) => p.id)), toAdd = mine.filter((p: any) => !added.has(p.id));
  const show = () => {
    const tab = tabs.find(t => location.hash === "#" + t) ?? "programs";
    for (const a of $("tabs").children) a.ariaCurrent = a.hash === "#" + tab ? "page" : null;
    for (const s of document.querySelectorAll<HTMLElement>("[data-tab]")) s.hidden = s.dataset.tab !== tab;
    $("write").hidden = tab !== "posts" || rank < 2;
    $("invite").hidden = tab !== "members" || rank < 2;
    $("add").hidden = tab !== "programs" || !rank || !toAdd.length;
  };
  show();
  addEventListener("hashchange", show, { signal: untilLeave() });
  // a notification about this team means there's something new to show
  addEventListener("click", e => {
    if ((e.target as Element).closest<HTMLAnchorElement>("#notes-list a, .toast a")?.pathname === location.pathname) setTimeout(again);
  }, { signal: untilLeave() });

  $("member-list").innerHTML = t.members.map((m: any, i: number) => `<li>${avatar(m.nick || m.name, m.img, m.name)}
    <div>${personLink(m.name, m.nick)} ${roles[m.role] ? `<span class="badge">${roles[m.role]}</span>` : ""} ${m.offered || m.online ? `<span class="quiet">${[m.offered && "Asked to lead", m.online && "Online"].filter(Boolean).join(" · ")}</span>` : ""}</div>
    ${rank >= 2 && rank > ranks[m.role]! ? `<button class="btn btn-icon" data-member="${i}" aria-label="Options for ${esc(m.nick || m.name)}" aria-haspopup="menu">${icon("dots")}</button>` : ""}</li>`).join("");
  $("member-list").onclick = (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-member]"), m = b && t.members[b.dataset.member!];
    if (!m) return;
    const items: Item[] = [["Remove", async () => await sure(`Remove ${m.nick || m.name} from ${t.name}?`, "Remove", { save: async () => (await api(at + member(m.name), {}, "DELETE")).error }) && again()]];
    if (rank === 3) items.unshift(m.offered ? ["Cancel Offer", () => go(b, `/invites/${encodeURIComponent(m.name)}`, {}, "DELETE")]
      : ["Make Leader", async () => await sure(`Make ${m.nick || m.name} the leader of ${t.name}?`, "Make Leader", { kind: "btn-main", save: async () => (await api(at + "/leader", { name: m.name }, "PUT")).error }) && again()]);
    if (rank === 3) items.unshift([m.role === "captain" ? "Make Member" : "Make Captain", () => go(b, member(m.name), { role: m.role === "captain" ? "member" : "captain" }, "PUT")]);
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
    if (await pickPrograms({ title: "Add Programs", word: "Add", programs: toAdd, save: async ids => (await api(at + "/programs", { ids })).error })) again();
  };

  $("invite").onclick = async () => {
    if (await pickPeople({ me: me.name!, taken: [...t.members, ...t.invites], save: async names => (await api(at + "/invites", { names })).error })) again();
  };

  $("program-list").innerHTML = t.programs.map((p: any) => card({ ...toCard(p), dots: rank === 3 || p.by === me.name ? p.id : "" })).join("") || `<p class="none">No programs yet.</p>`;
  $("program-list").onclick = (e: MouseEvent) => { cardMenu(e, (id, b) => [["Take Off the Team", () => go(b, `/programs/${id}`, {}, "DELETE")]]); }; // handing back false would stop the links

  const programs = (me.programs ?? []).filter(p => !p.private).map((p: any) => ({ ...p, url: "/program/" + p.id }));
  $("write").onclick = async () => {
    if (await askPost({ user: me.name!, programs: t.programs.map((p: any) => ({ ...p, url: "/program/" + p.id })), as: t.name, onSend: async (text, program, team) => (await api("/posts", { text, program: program?.id, team })).error })) again();
  };
  if (broke) tell(broke);
  else openNews($("post-list"), {
    user: me.name, nick: me.nick, img: me.img, bonds: Object.fromEntries(posts.map(p => [p.by, p.bond!])), follow: saveFollow,
    programs, start: posts, plain: true, saves: true,
  });
};
