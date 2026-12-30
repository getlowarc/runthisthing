// The top of every program screen: name, buttons and tabs
import { withMenu } from "../menu.ts";
import { $, esc, icon, personLink, short } from "../page.ts";
import { copyLink } from "../tell.ts";

const icons = { Run: "player-play", Code: "code", Docs: "book", Discussion: "message-circle", Forks: "git-fork", Suggestions: "git-pull-request", Collaboration: "users", History: "history" };
export type Tab = keyof typeof icons;
type About = {
  by: string; byNick?: string; from?: { name: string; to: string }; tabs: Tab[]; to: (tab: Tab) => string; counts: Partial<Record<Tab, number>>; likes: number; liked: number;
  canSave: boolean; isOwner?: boolean; isPrivate?: boolean; held?: boolean; canSuggest?: boolean; behind?: boolean; onLike: (on: boolean) => Promise<unknown>; onPost: () => unknown;
};

export const tabList = (tabs: Tab[], to: (tab: Tab) => string, counts: Partial<Record<Tab, number>> = {}) => `<nav class="tabs program-tabs" aria-label="Program">
    ${tabs.map(tab => [tab, counts[tab]] as const).map(([tab, n]) => `<a class="btn" href="${to(tab)}" aria-label="${tab}${n ? `, ${n}` : ""}" title="${tab}"><span>${icon(icons[tab])}<span class="word">${tab}<span class="quiet">${n ? " " + n : ""}</span></span></span></a>`).join("")}
  </nav>`;

export function programTop(selected: Tab | undefined, name: string, about: About) {
  const { by, byNick, from, counts, canSave, isOwner, isPrivate, held, canSuggest, behind } = about, canReport = isPrivate ? !isOwner : !canSave;
  const copy = (word: string, more = "") => `<button class="btn copy ${more}"><span>${icon("share")}${word}</span></button>`;
  const post = (more = "") => `<button class="btn post-it ${more}"><span>${icon("news")}Post</span></button>`;
  // you can only post programs you're a collaborator on, and not private ones, so for the rest Share just copies the link
  const share = canSave && !isPrivate ? withMenu("share-it", `class="btn"><span>${icon("share")}Share</span>`, copy("Copy Link") + post()) : copy("Share");
  const forkCount = counts.Forks || "";
  const send = `<span>${icon("git-pull-request")}Suggest Changes</span>`;
  $("top").innerHTML = `
  <div class="program-top">
    <div class="program-name">
      <h1 id="name"></h1>
      <p class="quiet">${isPrivate ? `<span class="is-private">${icon("lock")}${held ? "Under Review" : "Private"}</span> · ` : ""}by ${personLink(by, byNick)}</p>
      ${from ? `<p class="quiet">forked from <a href="${from.to}">${esc(from.name)}</a></p>` : ""}
    </div>
    <div class="program-do">
      <button class="btn btn-second" id="like" aria-pressed="false"><span><svg aria-label="Thumbs-up"><use href="#thumb-up"/></svg><span id="likes"></span></span></button>
      ${isPrivate ? "" : `<button class="btn btn-second no-phone fork"><span>${icon("git-fork")}Fork ${forkCount}</span></button>`}
      ${canSuggest ? `<button class="btn btn-second no-phone suggest">${send}</button>` : ""}
      <div class="no-phone">${share}${!canReport ? "" : `<button class="btn btn-icon report" aria-label="Report" title="Report">${icon("flag")}</button>`}</div>
      ${canSave ? `<button class="btn btn-icon no-phone set-up" aria-label="Settings" title="Settings">${icon("settings")}</button>` : ""}
      ${withMenu("more-do", `class="btn btn-icon" aria-label="More">${icon("dots")}`, `
          ${isPrivate ? "" : `<button class="btn when-small fork"><span>${icon("git-fork")}Fork ${forkCount}</span></button>`}
          ${canSuggest ? `<button class="btn when-small suggest">${send}</button>` : ""}
          ${canSave && !isPrivate ? copy("Copy Link", "when-small") + post("when-small") : copy("Share", "when-small")}
          ${behind && canSave ? `<button class="btn" id="update"><span>${icon("git-fork")}Get New Changes</span></button>` : ""}
          <button class="btn" id="download-files"><span>${icon("download")}Download</span></button>
          ${canSave ? `<button class="btn when-small set-up"><span>${icon("settings")}Settings</span></button>` : ""}
          ${isOwner ? `<button class="btn" id="rename"><span>${icon("pencil")}Rename</span></button>${held ? "" : `<button class="btn" id="hide"><span>${icon(isPrivate ? "world" : "lock")}Make ${isPrivate ? "Public" : "Private"}</span></button>`}<button class="btn" id="delete"><span>${icon("trash")}Delete</span></button>` : !canReport ? "" : `<button class="btn report"><span>${icon("flag")}Report</span></button>`}`)}
    </div>
  </div>

  ${tabList(about.tabs, about.to, counts)}`;
  pickTab(selected);
  $("name").textContent = name;
  const like = $("like"), others = about.likes - about.liked;
  const setLike = (on: boolean) => {
    like.ariaPressed = on;
    $("likes").textContent = short.format(others + +on);
  };
  setLike(!!about.liked);
  like.disabled = canSave;
  let waiting = false;
  like.onclick = async () => {
    if (waiting) return;
    waiting = true;
    const on = like.ariaPressed !== "true";
    setLike(on);
    if (!await about.onLike(on)) setLike(!on);
    waiting = false;
  };
  for (const b of document.querySelectorAll<HTMLElement>("#top .copy")) b.onclick = () => copyLink(location.href);
  for (const b of document.querySelectorAll<HTMLElement>("#top .post-it")) b.onclick = about.onPost;
}

/** Docs only shows up when there are some, even ones that aren't saved yet */
export const docsTab = (paths: Iterable<string>) => {
  const tab = document.querySelector<HTMLElement>('.program-tabs [title="Docs"]');
  if (tab) tab.hidden = ![...paths].some(p => /\.md$/i.test(p));
};

export const pickTab = (tab = "") => {
  for (const a of document.querySelectorAll<HTMLAnchorElement>(".program-tabs a")) {
    const here = a.title.toLowerCase() === tab.toLowerCase();
    a.ariaCurrent = here ? "page" : null;
  }
};
