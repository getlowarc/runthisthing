// Notifications, in the bell's list and as they come in
import { lessonAt } from "../address.ts";
import { call } from "./account/account.ts";
import { listen } from "./live.ts";
import { isMenuOpen } from "./menu.ts";
import { $, ago, esc, setUnread, type Me } from "./page.ts";
import { profileOf } from "./people/bond.ts";
import { tell } from "./tell.ts";

type Note = { kind: string; at: number; new?: number; name?: string; nick?: string; program?: string; programName?: string; post?: number; lesson?: string; comment?: number; team?: string; text?: string; html?: string; reason?: string; removedKind?: string };

/** What happened, and where to see it. link makes the names, since the whole line is one link in the bell's list */
const about = (n: Note, link: (words: string, to: string) => string): [string, string] => {
  const program = `/program/${n.program}`, at = (n.program ? program + "/discussion" : n.lesson ? lessonAt(n.lesson) : "/") + "#comment-" + n.comment;
  const who = link(n.nick || n.name || "", profileOf(n.name ?? "")), on = (to = program) => link(n.programName ?? "", to);
  const team = `/team/${encodeURIComponent(n.team ?? "")}`;
  const kinds: Record<string, () => [string, string]> = {
    follow: () => [`${who} followed you`, profileOf(n.name!)],
    fork: () => [`${who} forked ${on()}`, program],
    suggest: () => [`${who} suggested changes to ${on()}`, `${program}/suggestions/${n.comment}`],
    invite: () => [`${who} invited you to ${on("/")}`, "/"], // you say yes on News
    owner: () => [`${who} wants you to be the owner of ${on(program + "/collaboration")}`, program + "/collaboration"],
    team: () => [`${who} invited you to the team ${link(n.team ?? "", team)}`, team],
    "team-lead": () => [`${who} wants you to lead ${link(n.team ?? "", team)}`, team],
    "team-ask": () => [`${who} wants to join ${link(n.team ?? "", team + "#members")}`, team + "#members"],
    "team-in": () => [`${who} let you join ${link(n.team ?? "", team)}`, team],
    switch: () => [`${who} invited you to switch into their account`, "/settings#accounts"],
    comment: () => [`${who} commented on ${n.program ? on() : "your post"}`, at],
    reply: () => [`${who} replied on ${n.program ? on() : n.lesson ? "a lesson" : "a post"}`, at],
    answer: () => [`${who} picked your answer on ${n.program ? on() : "a lesson"}`, at],
    mention: () => n.comment ? [`${who} mentioned you on ${n.program ? on() : n.lesson ? "a lesson" : "a post"}`, at] : [`${who} mentioned you in a post`, "/#post-" + n.post],
    removed: () => n.removedKind?.endsWith("-name") ? [{ "got-name": "You got the username you asked for", "no-name": "You can't have the username you asked for", "lost-name": "You weren't using your username, so someone else has it now" }[n.removedKind as "no-name"], n.removedKind === "no-name" ? "/settings" : "/profile"] : [(n.removedKind === "suspended" ? `Moderators suspended your account${n.text ? ` until ${new Date(+n.text).toLocaleDateString(undefined, { dateStyle: "long" })}` : ""}` : n.removedKind === "name" ? "Moderators changed your username" : `Moderators removed your ${{ comment: "comment", post: "post", program: "program", person: "nickname, picture, banner and bio", team: "team", suggestion: "suggestion" }[n.removedKind as "post"]}`) + `${n.reason ? ` for <b>${esc(n.reason)}</b>` : ""}`, "/legal#guidelines"],
  };
  return kinds[n.kind]?.() ?? ["", "/"];
};
const said = (n: Note) => n.removedKind === "suspended" ? "" : n.html || esc(n.text ?? "");
/** Formats the ones from comments and posts. It's a big file, so it only loads when there are some */
export async function formatNotes(list: Note[]) {
  const some = list.filter(n => n.text && ["comment", "reply", "answer", "mention", "post"].includes(n.removedKind ?? n.kind));
  if (some.length) try { const { brief } = await import("./comments/format.ts"); for (const n of some) n.html = brief(n.text!); } catch {} // then it's plain
}

export const noteRow = (n: Note) => {
  const [did, to] = about(n, words => `<b>${esc(words)}</b>`);
  return `<a class="note${n.new ? " new" : ""}" href="${to}"><span>${did} <span class="quiet">${ago(new Date(n.at))}</span></span>${said(n) && `<span class="quiet cut">${said(n)}</span>`}</a>`;
};
const noteToast = (n: Note) => {
  const [did, to] = about(n, (words, to) => `<a href="${to}">${esc(words)}</a>`), text = said(n);
  return (n.kind === "removed" ? `<a href="${to}">${did}</a>` : did) + (text && `<a class="said" href="${to}">${text}</a>`);
};

const minute = 60000, most = 3;
let waiting: (() => void)[] = [], last = 0, asked = -Infinity, timer = 0, news = false;

/** For when you open the bell, since they're all in there */
export const clearToasts = () => { waiting = []; document.querySelector(".toast-note")?.remove(); };

// one at a time, and never over another message, a popup or your code
const busy = () => document.hidden || isMenuOpen() || !!document.querySelector(".toast, dialog:modal") || /^\/program\/(new\b|[^/]+(\/code)?\/?$)/.test(location.pathname);
const next = () => {
  if (!busy()) waiting.shift()?.();
  timer = waiting.length ? window.setTimeout(next, 500) : 0;
};

// it's also how the site knows you're online, so it runs with every pop-up off too
// ponytail: loads the whole list each time. Needs its own small request once lots of people are on
const popsOff = (me: Me) => { const off: string[] = JSON.parse(me.notesOff ?? "[]"); return (kind: string) => off.includes(kind) || off.includes("pop-" + kind); };
async function check(me?: Me) {
  if (!me?.name || document.hidden || isMenuOpen() || performance.now() - asked < (news ? 1000 : 15000)) return;
  asked = performance.now();
  news = false;
  const { data, error } = await call("/notifications");
  if (error || isMenuOpen()) return;
  const list: Note[] = data, unread = list.filter(n => n.new);
  setUnread(unread.length < 50 ? unread.length : Math.max(50, me.unread ?? 0)); // it only lists 50
  // tabs share this, so you're only told once. After a while away the bell's number is enough
  const [at, when] = (localStorage.getItem("told") ?? "").split(" ").map(Number), recent = Date.now() - when! < 10 * minute;
  const from = Math.max(last, recent ? at! : 0), first = !recent;
  last = Math.max(from, ...list.map(n => n.at));
  localStorage.setItem("told", `${last} ${Date.now()}`);
  if (first) return;
  const off = popsOff(me);
  const came = unread.filter(n => n.at > from && !off(n.kind)).reverse(), more = came.length - most;
  await formatNotes(came.slice(0, most));
  waiting.push(...came.slice(0, most).map(n => () => void tell(noteToast(n), "note")));
  if (more > 0) waiting.push(() => void tell(`${more} more notification${more > 1 ? "s" : ""}`, "note", { word: "See All", go: () => $("notes")?.click() }));
  if (!timer) next();
}

export const watchNotes = (me: () => Me | undefined) => {
  const go = () => void check(me());
  let live: ReturnType<typeof listen> | undefined, who: string | undefined;
  const heard = () => {
    news = true;
    go();
    if (news && !document.hidden) setTimeout(() => news && heard(), 2000); // the bell's list was open
  };
  const start = () => { // it's a different room if you switch
    const name = me()?.name;
    if (name === who) return;
    live?.stop();
    live = (who = name) ? listen("/notifications", heard) : undefined;
  };
  setTimeout(() => { start(); go(); }, 2000);
  setInterval(() => {
    start();
    // being online runs out after 3 minutes, so this can't be any slower. See onlineTo
    if (performance.now() - asked > (live?.on() ? 2.4 : .9) * minute) go();
  }, minute / 2);
  document.addEventListener("visibilitychange", go);
};
