import { api, call } from "./account/account.ts";
import { wayNames, ways } from "./account/forms.ts";
import type { Swap } from "./app.ts";
import { newsKinds, noteKinds } from "../noteKinds.ts";
import { money } from "../promos.ts";
import { $, avatar, esc, getMe, leave, personLink, picks, switchTo, type Me } from "./page.ts";
import { pickPeople } from "./pick.ts";
import { profileOf, saveBlock } from "./people/bond.ts";
import { showPresets } from "./presets.ts";
import { ask, askInvite, buttons, sure } from "./popup.ts";
import { button, make } from "./program/parts.ts";
import { goTo, onSend, send, type Get } from "./send.ts";
import { tell } from "./tell.ts";
import { twoStep } from "./two-step.ts";
import { again as reload } from "./visit.ts";

/** Every notification, with if it goes in the bell and if it pops up. Turning one off in the bell turns off both */
function askNotes(me: Me) {
  const off: string[] = JSON.parse(me.notesOff ?? "[]"), columns = [["", "Bell"], ["pop-", "Pop-Up"]] as const;
  const row = (kind: string, label: string) => `<tr><th scope="row">${label}</th>${columns.map(([pop, word]) =>
    `<td><label><input type="checkbox" name="${pop + kind}" aria-label="${label}, ${word}" ${off.includes(pop + kind) ? "" : "checked"} ${pop + kind === "removed" ? "disabled" : ""}></label></td>`).join("")}</tr>`;
  let all: HTMLInputElement[];
  return ask(`<h2>Notifications</h2><table class="note-kinds"><thead><tr><td></td>${columns.map(([, word]) => `<th scope="col">${word}</th>`).join("")}</tr></thead>
    <tbody>${row("all", "All")}${Object.entries(noteKinds).map(([kind, label]) => row(kind, label)).join("")}</tbody></table>${buttons("Save")}`, {
    fill: box => {
      all = [...box.querySelectorAll("input")];
      const [bellAll, popAll, ...rest] = all as [HTMLInputElement, HTMLInputElement, ...HTMLInputElement[]];
      const bells = rest.filter((b, i) => i % 2 === 0 && b.name !== "removed"), pops = rest.filter((_, i) => i % 2);
      const show = () => {
        for (const b of bells) {
          const pop = pops.find(p => p.name === "pop-" + b.name)!;
          if (pop.disabled === b.checked) pop.checked = b.checked;
          pop.disabled = !b.checked;
        }
        for (const [one, list] of [[bellAll, bells], [popAll, pops.filter(p => !p.disabled)]] as const) {
          one.checked = list.every(b => b.checked);
          one.indeterminate = !one.checked && list.some(b => b.checked);
        }
      };
      box.querySelector("table")!.onchange = e => {
        const b = e.target as HTMLInputElement;
        if (b === bellAll || b === popAll) for (const one of b === popAll ? pops.filter(p => !p.disabled) : bells) one.checked = b.checked;
        show();
      };
      show();
    },
    save: async () => {
      const off = all.slice(2).filter(b => !b.checked).map(b => b.name), { error } = await call("/me/notes", { off }, "PUT");
      if (!error) me.notesOff = JSON.stringify(off);
      return error;
    },
  });
}

function askNews(me: Me) {
  const was: string[] = JSON.parse(me.newsOff ?? "[]"), kinds = Object.entries(newsKinds);
  return ask(`<h2>News</h2><fieldset><legend>Activity</legend>${kinds.map(([kind, label]) => `<label><input type="checkbox" name="${kind}" ${was.includes(kind) ? "" : "checked"}> ${label}</label>`).join("")}</fieldset>${buttons("Save")}`, {
    save: async get => {
      const off = kinds.map(([kind]) => kind).filter(kind => !get(kind)), { error } = await call("/me/news", { off }, "PUT");
      if (!error) me.newsOff = JSON.stringify(off);
      return error;
    },
  });
}

/** Everyone you blocked and the posts you hid, with a way to undo each one */
async function showHidden(me: Me) {
  const { data, error } = await api("/me/hidden");
  if (tell(error)) return;
  const { people, posts } = data as { people: { name: string; nick: string; img?: string }[]; posts: { id: number; text: string; by: string; byNick: string }[] };
  const undo = (word: string, about: string, value: string | number) => `<button type="button" class="btn btn-second can-load" value="${value}" aria-label="${word} ${esc(about)}"><span>${word}</span></button>`;
  $("blocked").innerHTML = people.map(p => `<li>${avatar(p.nick || p.name, p.img, p.name)}<div>${personLink(p.name, p.nick)}</div>${undo("Unblock", p.nick || p.name, p.name)}</li>`).join("") || `<li class="none">Nobody yet.</li>`;
  $("hidden-box").hidden = !posts.length;
  let line = esc;
  if (posts.length) try { line = (await import("./comments/format.ts")).brief; } catch {} // then it's plain
  $("hidden-posts").innerHTML = posts.map(p => `<li><div>${personLink(p.by, p.byNick)}<p class="quiet cut">${line(p.text)}</p></div>${undo("Show It", `post by ${p.byNick || p.by}`, p.id)}</li>`).join("");
  const onUndo = (list: HTMLElement, go: (value: string) => Promise<{ error: string }>) => {
    list.onclick = async e => {
      const b = (e.target as Element).closest<HTMLButtonElement>("button[value]");
      if (b && await send(b, () => go(b.value))) await showHidden(me);
    };
  };
  onUndo($("blocked"), async name => ({ error: await saveBlock(name, false) }));
  onUndo($("hidden-posts"), id => api("/posts/" + id, { hidden: false }, "PATCH"));
  $("block").onclick = async () => {
    if (await pickPeople({ me: me.name!, taken: [{ name: me.name!, nick: "" }, ...people], title: "Block People", word: "Block", icon: "x", save: async names => {
      const wrong = (await Promise.all(names.map(name => saveBlock(name, true)))).find(error => error);
      if (wrong) void showHidden(me); // some of them might have worked
      return wrong;
    } })) await showHidden(me);
  };
}

/** The accounts you can switch into, and who can switch into this one */
async function showAccounts(me: Me) {
  const { data, error } = await api("/switch");
  if (tell(error)) return;
  type Account = { name: string; nick: string; img?: string; accepted: number; ready?: number };
  const { people, accounts } = data as { people: Account[]; accounts: Account[] };
  const list = (box: HTMLElement, all: Account[], quiet: (a: Account) => string, words: (a: Account) => string[], go: (word: string, a: Account, b: Element) => Promise<unknown>) => {
    box.innerHTML = all.map(a => `<li>${avatar(a.nick || a.name, a.img, a.name)}<div>${personLink(a.name, a.nick)}${quiet(a) && `<p class="quiet">${quiet(a)}</p>`}</div>${words(a).map(word =>
      `<button type="button" class="btn btn-second can-load" value="${word}" aria-label="${word} ${esc(a.nick || a.name)}"><span>${word}</span></button>`).join("")}</li>`).join("") || `<li class="none">Nobody yet.</li>`;
    box.onclick = async e => {
      const b = (e.target as Element).closest<HTMLButtonElement>("button[value]");
      if (b && await go(b.value, all[[...box.children].indexOf(b.closest("li")!)]!, b)) reload();
    };
  };
  const at = (a: Account) => "/switch/" + encodeURIComponent(a.name), who = (a: Account) => a.nick || a.name;
  list($("can-switch"), accounts, a => a.accepted && !a.ready ? me.twoStep ? "Needs an upgrade" : "Needs two-step sign-in or an upgrade" : "", a => a.accepted ? a.ready ? ["Leave", "Switch"] : ["Leave"] : ["Answer"], async (word, a, b) => {
    if (word === "Switch") return switchTo(b, a.name);
    if (word === "Leave") return sure(`Stop switching into ${who(a)}?`, "Leave", { save: async () => (await api(at(a), undefined, "DELETE")).error });
    return askInvite(`Switch into ${who(a)}'s account whenever you want?`, "Accept", async yes => (await api(at(a), undefined, yes ? "PUT" : "DELETE")).error);
  });
  list($("switchers"), people, a => a.accepted ? "" : "Invited", () => ["Remove"], async (_, a) =>
    sure(`Stop ${who(a)} from switching into this account?`, "Remove", { save: async () => (await api("/switchers/" + encodeURIComponent(a.name), undefined, "DELETE")).error }));
  $("add-switcher").onclick = async () => {
    if (await pickPeople({ me: me.name!, taken: [{ name: me.name!, nick: "" }, ...people], title: "Add People", word: "Add", save: async names => (await api("/switchers", { names })).error })) await showAccounts(me);
  };
}

declare const setTheme: () => void; // from theme.js

export default async (swap: Swap) => {
  // from the emails about changing your username or email
  const query = new URLSearchParams(location.search), token = query.get("username"), oldLink = query.has("error") && !query.has("way");
  let problem = "";
  if (query.has("session")) await api("/upgrade/done", { session: query.get("session") });
  if (token || query.has("error") || query.has("session")) history.replaceState(null, "", location.pathname); // it's as good as a password, so don't leave it in the address
  if (token) {
    const { data, error } = await api("/username/confirm", { token });
    if (!error) await leave(profileOf(data.name));
    problem = error;
  }

  const [me, { data: session, error }, { data: accounts, error: broke }, on, mine] = await Promise.all([getMe(), api("/auth/get-session"), api("/auth/list-accounts"), ways(), api("/usernames/mine")]);
  if (!error && !session?.user) await leave(token || oldLink ? "/account?error" : "/account?next=/settings");
  swap(me.name || error ? me : { ...me, name: session.user.email, programs: [] });
  if (tell(error || broke)) return document.querySelector("main")!.replaceChildren();
  $("now").textContent = session.user.email;
  $("username").hidden = $("profile-group").hidden = $("notes-group").hidden = $("news-group").hidden = $("privacy-group").hidden = !me.name;
  $("username-now").textContent = "@" + me.name;
  for (const part of document.querySelectorAll<HTMLElement>("[data-own]")) part.hidden = !!me.switched; // these take signing in to it
  $("accounts-group").hidden = !me.name || !!me.switched;
  const really = me.switched && me.accounts?.[0]?.name; // your own is always first
  if (really) {
    $("really").hidden = false;
    $("really-now").textContent = "@" + really;
    $("switch-back").onclick = () => switchTo($("switch-back"), really);
  }
  if (problem || oldLink) tell(problem || "That link doesn't work anymore.");

  $("plan-now").textContent = me.paid ? "Upgraded" : "Free";
  const act = (word: string, kind: string, path: string, about: object, ask?: () => Promise<unknown>) => {
    const b = button(word, kind, async () => {
      if (ask && !await ask()) return;
      const done = await send(b, async () => {
        const said = await api("/upgrade/" + path, about);
        return said.data.url ? goTo(said.data.url) : said;
      });
      if (done) reload();
    });
    $("plan-do").append(b);
  };
  const showPlan = async () => {
    const { data: plan, error } = me.billing ? await api("/upgrade/plan") : { data: {}, error: "" };
    const ends = plan.until ?? me.until, until = ends && new Date(ends).toLocaleDateString(undefined, { dateStyle: "long" });
    if (error) tell(error);
    if (until) $("plan-next").textContent = !plan.until ? `Ends ${until}` : plan.failing ? "Your payment didn't go through." : plan.ending ? `Ends ${until}` : `${money(plan.cents)} a ${plan.every}. Renews ${until}`;
    if (me.billing) act(plan.failing ? "Fix Payment" : "Manage", "btn-second", "manage", {});
    if (plan.ending && !plan.failing) act("Keep It", "btn-main", "cancel", { keep: true });
    else if (plan.until) act("Cancel", "btn-second", "cancel", {}, () => sure("Cancel your upgrade? " + (plan.failing ? "It ends now." : `You keep it until ${until}.`), "Cancel Upgrade", { no: "Keep It" }));
    if (!me.paid) $("plan-do").append(Object.assign(make("a", "btn btn-main"), { href: "/upgrade", innerHTML: "<span>Upgrade</span>" }));
    if (location.hash === "#plan") $("plan").scrollIntoView(); // everything above it is filled in now
  };
  void showPlan();

  const themes = ["System", "Light", "Dark"], theme = document.documentElement.dataset.theme;
  picks($("theme"), "Theme", themes, themes.find(t => t.toLowerCase() === theme) ?? "System", word => {
    if (word === "System") localStorage.removeItem("theme");
    else localStorage.setItem("theme", word.toLowerCase());
    setTheme();
  });
  showPresets($("presets"));

  const showOnline = () => picks($("online"), "Show When I'm Online", ["On", "Off"], me.showsOnline ? "On" : "Off", async word => {
    const { error } = await call("/me/online", { on: word === "On" }, "PUT");
    if (error) { tell(error); showOnline(); } // it has to say what's really saved
    else me.showsOnline = +(word === "On");
  });
  showOnline();
  $("notes-open").onclick = () => askNotes(me);
  $("news-open").onclick = () => askNews(me);
  if (me.name) void showHidden(me);
  if (me.name && !me.switched) void showAccounts(me).then(() => { if (location.hash === "#accounts") $("accounts").scrollIntoView(); });

  type Said = { error?: string; done?: string; next?: string };
  const form = (id: string, call: (get: Get) => Promise<Said | void>) => onSend<Said>($(id), async get => {
    const said = await call(get);
    return said && { ...said, error: said.error === "Invalid password" ? "That password isn't right." : said.error };
  }, ({ done, next }) => {
    if (!done && !next) return;
    tell(done || next, done ? "good" : "info");
    $(id).reset();
  });

  // Change opens a setting's form, Cancel folds it back up and forgets what you typed
  const fold = (row: HTMLFormElement, open: boolean) => {
    const opener = row.querySelector<HTMLElement>(".setting-open"), box = row.querySelector<HTMLElement>(".setting-fold");
    if (!opener || !box) return;
    box.hidden = !open;
    opener.hidden = open;
    if (open) box.querySelector<HTMLElement>("input:not(:disabled), textarea:not(:disabled)")?.focus();
    else { row.reset(); tell(""); opener.focus(); }
  };
  for (const row of document.querySelectorAll<HTMLFormElement>("form.setting")) {
    row.querySelector<HTMLElement>(".setting-open")?.addEventListener("click", () => fold(row, true));
    row.querySelector<HTMLElement>(".setting-cancel")?.addEventListener("click", () => fold(row, false));
    if (problem && row.id === "username" || oldLink && row.id === "email") fold(row, true); // a bad link from an email
  }

  form("username", async get => {
    const { error } = await api("/username", { name: get("name") });
    return error ? { error } : { next: `Check ${session.user.email} to okay it.` };
  });
  // one at a time, so the boxes turn into a Cancel button while you wait
  const showRequest = async (first?: typeof mine) => {
    const { data } = first ?? await api("/usernames/mine"), asked = !!data.name, box = $("request");
    box.hidden = !me.name;
    for (const label of box.querySelectorAll("label")) { label.hidden = asked; label.lastElementChild.disabled = asked; }
    $("request-now").hidden = !asked;
    $("request-now").textContent = !asked ? "" : `@${data.name} · ` + (data.ready ? `Yours after ${new Date(data.ready).toLocaleDateString(undefined, { dateStyle: "long" })} unless they come back` : "Waiting for moderators");
    box.querySelector(".can-load span").textContent = asked ? "Cancel Request" : "Request";
    box.dataset.asked = asked ? "yes" : "";
    // while you wait, the row just says what you asked for, with a way to cancel it
    box.querySelector(".setting-fold").hidden = !asked;
    box.querySelector(".setting-open").hidden = asked;
    box.querySelector(".setting-cancel").hidden = asked;
  };
  void showRequest(mine); // loading it later would push the rest down while you're clicking
  form("request", async get => {
    const { error } = $("request").dataset.asked ? await api("/usernames/mine", undefined, "DELETE") : await api("/usernames", { name: get("name"), why: get("why") });
    if (error) return { error };
    $("request").reset();
    await showRequest();
  });
  form("email", async get => {
    const { error } = await api("/auth/change-email", { newEmail: get("email"), callbackURL: location.pathname });
    return error ? { error } : { next: `Check ${session.user.email} to okay it.` };
  });
  // people who only use Google or GitHub don't have a password, but can add one
  const has = (way: string) => Array.isArray(accounts) && accounts.some((a: { providerId: string }) => a.providerId === way);
  const showPassword = () => {
    const none = !has("credential");
    for (const id of ["password-now", "delete-password"]) { $(id).hidden = none; $(id).querySelector("input").disabled = none; }
    $("password").querySelector(".setting-open span").textContent = none ? "Add" : "Change";
    $("password").querySelector(".can-load span").textContent = none ? "Add Password" : "Change Password";
  };
  showPassword();
  form("password", async get => {
    if (!has("credential")) {
      const { error } = await api("/password", { password: get("new") });
      if (error) return { error };
      accounts.push({ providerId: "credential" });
      showPassword();
      return { done: "Added." };
    }
    const { error } = await api("/auth/change-password", { currentPassword: get("now"), newPassword: get("new"), revokeOtherSessions: true });
    return error ? { error } : { done: "Changed." };
  });
  twoStep(!!session.user.twoFactorEnabled, me.name ?? "account", () => has("credential"));
  if (location.hash === "#two-step") $("two-step").scrollIntoView({ block: "center" });
  const again = (error: string) => /fresh|expired/i.test(error) ? "Sign out and back in, then try again." : error;
  for (const way of on) {
    $("ways").insertAdjacentHTML("beforeend", `<form class="setting" id="way-${way}"><div class="setting-top"><h3>${wayNames[way]}</h3>
      <button class="btn btn-second can-load"><span></span></button></div></form>`);
    const row = $("way-" + way), words = () => { row.querySelector("span").textContent = has(way) ? "Disconnect" : "Connect"; };
    words();
    form("way-" + way, async () => {
      if (!has(way)) {
        const { data, error } = await api("/auth/link-social", { provider: way, callbackURL: "/settings", errorCallbackURL: "/settings?way=" + way, disableRedirect: true });
        return data.url ? goTo(data.url) : { error };
      }
      const { error } = await api("/auth/unlink-account", { accountId: accounts.find((a: { providerId: string }) => a.providerId === way).id });
      if (error) return { error: /last/i.test(error) ? "Add a password first." : again(error) };
      accounts.splice(accounts.findIndex((a: { providerId: string }) => a.providerId === way), 1);
      words();
    });
  }
  const wayError = query.get("way");
  if (wayError && $("way-" + wayError)) tell(/already|linked/.test(query.get("error") ?? "") ? "That one's already used by another account." : "That didn't work. Try again.");
  form("others", async () => {
    if (await sure("Sign out everywhere else?", "Sign Out", { save: async () => (await api("/auth/revoke-other-sessions", {})).error })) return { done: "Done." };
  });
  form("delete", async get => {
    await sure("Delete your account, with your profile, programs and posts? You can't undo this.", "Delete", { save: async () => {
      const { error } = await api("/auth/delete-user", { ...has("credential") && { password: get("password") }, callbackURL: "/" });
      return error === "Invalid password" ? "That password isn't right." : error ? again(error) : goTo("/account");
    } });
  });
};
