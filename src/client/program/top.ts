// The top of every program screen: name, buttons and tabs
import { $, esc, icon, personLink, short } from "../page.ts";

const icons = { Run: "player-play", Code: "code", Docs: "book", Discussion: "message-circle", Forks: "git-fork", Suggestions: "git-pull-request", Developers: "users" };
export type Tab = keyof typeof icons;
type About = {
  by: string; byNick?: string; from?: { name: string; to: string }; tabs: Tab[]; to: (tab: Tab) => string; counts: Partial<Record<Tab, number>>; likes: number; liked: number;
  canSave: boolean; isOwner?: boolean; canSuggest?: boolean; onLike: (on: boolean) => Promise<unknown>;
};

export const tabList = (tabs: Tab[], to: (tab: Tab) => string, counts: Partial<Record<Tab, number>> = {}) => `<nav class="tabs program-tabs" aria-label="Program">
    ${tabs.map(tab => [tab, counts[tab]] as const).map(([tab, n]) => `<a class="btn" href="${to(tab)}" aria-label="${tab}${n ? `, ${n}` : ""}" title="${tab}"><span>${icon(icons[tab])}<span class="word">${tab}<span class="quiet">${n ? " " + n : ""}</span></span></span></a>`).join("")}
  </nav>`;

export function programTop(selected: Tab | undefined, name: string, about: About) {
  const { by, byNick, from, counts, canSave, isOwner, canSuggest } = about;
  const share = `<button class="btn share"><span>${icon("share")}<span>Share</span></span></button>`;
  const forkCount = counts.Forks || "";
  const send = `<span>${icon("git-pull-request")}Suggest changes</span>`;
  $("top").innerHTML = `
  <div class="program-top">
    <div class="program-name">
      <h1 id="name"></h1>
      <p class="quiet">by ${personLink(by, byNick)}</p>
      ${from ? `<p class="quiet">forked from <a href="${from.to}">${esc(from.name)}</a></p>` : ""}
    </div>
    <div class="program-do">
      <button class="btn btn-second" id="like" aria-pressed="false"><span><svg aria-label="Thumbs-up"><use href="#thumb-up"/></svg><span id="likes"></span></span></button>
      <button class="btn btn-second no-phone fork"><span>${icon("git-fork")}Fork ${forkCount}</span></button>
      ${canSuggest ? `<button class="btn btn-second no-phone suggest">${send}</button>` : ""}
      <div class="no-phone">${share}${canSave ? "" : `<button class="btn btn-icon report" aria-label="Report" title="Report">${icon("flag")}</button>`}</div>
      <details class="more ${isOwner || !canSave ? "" : "phone"}" id="more-do">
        <summary class="btn btn-icon" aria-label="More">${icon("dots")}</summary>
        <div>
          <button class="btn when-small fork"><span>${icon("git-fork")}Fork ${forkCount}</span></button>
          ${canSuggest ? `<button class="btn when-small suggest">${send}</button>` : ""}
          ${share.replace("share", "when-small share")}
          ${isOwner ? `<button class="btn" id="rename"><span>Rename</span></button><button class="btn" id="delete"><span>${icon("trash")}Delete</span></button>` : canSave ? "" : `<button class="btn report"><span>${icon("flag")}Report</span></button>`}
        </div>
      </details>
    </div>
  </div>

  ${tabList(about.tabs, about.to, counts)}`;
  pickTab(selected);
  $("name").textContent = name;
  const like = $("like"), others = about.likes - about.liked;
  const setLike = (on: boolean) => {
    like.classList.toggle("is-selected", on);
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
  for (const b of document.querySelectorAll<HTMLElement>(".share")) b.onclick = async () => {
    await navigator.clipboard.writeText(location.href);
    b.querySelector("span span")!.textContent = "Copied";
    setTimeout(() => b.querySelector("span span")!.textContent = "Share", 2000);
  };
}
addEventListener("click", e => { const more = $("more-do"); if (more && !more.contains(e.target)) more.open = false; });

/** Docs only shows up when there are some, even ones that aren't saved yet */
export const docsTab = (paths: Iterable<string>) => {
  const tab = document.querySelector<HTMLElement>('.program-tabs [title="Docs"]');
  if (tab) tab.hidden = ![...paths].some(p => /\.md$/i.test(p));
};

export const pickTab = (tab = "") => {
  for (const a of document.querySelectorAll<HTMLAnchorElement>(".program-tabs a")) {
    const here = a.title.toLowerCase() === tab.toLowerCase();
    a.classList.toggle("is-selected", here);
    a.ariaCurrent = here ? "page" : null;
  }
};
