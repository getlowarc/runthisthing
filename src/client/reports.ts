// The Reports page, for moderators
import { lessonAt } from "../address.ts";
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { covered } from "./covered.ts";
import { $, ago, esc, getMe, icon, leave, personLink, show as showHeader } from "./page.ts";
import { ask, buttons } from "./popup.ts";
import { onSend, send, sends } from "./send.ts";
import { tell } from "./tell.ts";
import { needsTwoStep } from "./two-step.ts";
import { again } from "./visit.ts";

export default async (swap: Swap) => {
  const [me, { data, error }] = await Promise.all([getMe(), api("/reports")]);
  if (!me.name) await leave("/account?next=/reports");
  swap(me);
  if (me.moderator && !me.twoStep) return needsTwoStep();

  const nothing = `<p class="none">No reports.</p>`;
  if (error) tell(error);
  else if (!data.length) $("list").innerHTML = nothing;

  const what = (r: any) => (({
    comment: () => `Comment by ${personLink(r.by ?? "", r.byNick)} on <a href="${r.onProgram ? `/program/${r.onProgram}/discussion` : r.onLesson ? lessonAt(r.onLesson) : "/"}#comment-${r.target}">${r.onProgram ? "a program" : r.onLesson ? "a lesson" : "a post"}</a>`,
    post: () => `<a href="/#post-${r.target}">Post</a> by ${personLink(r.by, r.byNick)}`,
    program: () => `<a href="/program/${r.target}">${esc(r.name)}</a> by ${personLink(r.by, r.byNick)}`,
    person: () => `Profile of ${personLink(r.name, r.nick)}`,
    team: () => `Team <a href="/team/${encodeURIComponent(r.name)}">${esc(r.name)}</a>${r.by ? ` led by ${personLink(r.by, r.byNick)}` : ""}`,
    suggestion: () => `<a href="/program/${r.suggestedTo}/suggestions/${r.target}">Suggestion</a> by ${personLink(r.by, r.byNick)}`,
    site: () => `Let programs load from <b>${esc(r.target)}</b>`,
  }) as Record<string, () => string>)[r.kind]!();
  const links = (names: string[]) => names.length ? " · Linked to " + names.map(name => "@" + esc(name)).join(", ") : "";
  const removeWord: Record<string, string> = { comment: "Delete", post: "Delete", program: "Delete", person: "Clear Profile", team: "Delete", suggestion: "Delete" };

  // what moderators say to each other, loaded when you open it
  const talk = (row: HTMLElement, kind: string, target: string, count: number) => {
    const box = document.createElement("details"), at = `/notes/${kind}/${encodeURIComponent(target)}`;
    box.className = "talk";
    box.innerHTML = `<summary class="btn"><span>${icon("message-circle")}<span>Discussion${count ? " " + count : ""}</span></span></summary><div></div>
      <form><textarea name="text" rows="2" maxlength="2000" aria-label="Comment" required></textarea><button class="btn btn-second can-load"><span>Send</span></button></form>`;
    const form = box.querySelector("form")!;
    form.onkeydown = e => { if (sends(e)) { e.preventDefault(); form.requestSubmit(); } };
    const load = async () => {
      const { data, error } = await api(at);
      if (tell(error)) return;
      box.querySelector("summary span span")!.textContent = "Discussion" + (data.length ? " " + data.length : "");
      box.querySelector("div")!.innerHTML = data.map((n: any) => `<div class="comment"><div class="comment-body"><div class="comment-top"><span>${n.by ? personLink(n.by, n.byNick) : "Deleted account"}</span><span class="quiet">${ago(new Date(n.created))}</span></div><p class="said">${esc(n.text)}</p></div></div>`).join("");
    };
    box.ontoggle = () => { if (box.open) void load(); };
    onSend(form, get => api(at, { text: get("text") }), () => {
      form.reset();
      return load();
    });
    row.querySelector(".comment-body")!.append(box);
  };

  const date = (n: number) => new Date(n).toLocaleDateString(undefined, { dateStyle: "long" });
  const usernames = async () => {
    const { data } = await api("/usernames");
    if (!Array.isArray(data)) return;
    $("usernames-box").hidden = !data.length;
    $("usernames").replaceChildren(...data.map((r: any) => {
      const row = document.createElement("article"), mine = r.votes.find((v: any) => v.name === me.moderator)?.yes;
      row.className = "comment";
      row.innerHTML = `<div class="comment-body">
        <div class="comment-top"><span>${personLink(r.by, r.byNick)} wants ${personLink(r.name, r.nick)}</span><span class="quiet">${ago(new Date(r.created))}</span></div>
        <p class="said">${esc(r.why)}</p>
        <ul class="quiet"><li>Last used ${date(r.used)}</li><li>Joined ${date(r.joined)}</li><li>${r.programs} ${r.programs === 1 ? "program" : "programs"}</li>${r.votes.map((v: any) => `<li><b>${v.yes ? "Yes" : "No"}</b>: ${esc(v.name)}</li>`).join("")}</ul>
        ${r.ready ? `<p>Changes hands after ${date(r.ready)}</p>` : `<div class="program-do">${[["yes", "Yes", 1], ["no", "No", 0]].map(([value, word, n]) => `<button class="btn btn-second can-load" value="${value}" aria-pressed="${mine === n}"><span>${word}</span></button>`).join("")}</div>`}
      </div>`;
      if (!r.ready) row.querySelector<HTMLElement>(".program-do")!.onclick = async e => {
        const b = (e.target as Element).closest<HTMLButtonElement>(".btn");
        if (b && await send(b, () => api(`/usernames/${r.id}/vote`, { yes: b.value === "yes" }))) await usernames();
      };
      talk(row, "username", String(r.id), r.notes);
      return row;
    }));
  };

  /** A button for something that takes 2 moderators. Pressing it again takes your vote back */
  const voteButton = (value: string, word: string, votes: string[], kind = "btn-second") => `<button class="btn ${kind} can-load" value="${value}" aria-pressed="${votes.includes(me.moderator!)}"${votes.length ? ` title="${votes.join(", ")}"` : ""}><span>${word}${votes.length ? ` (${votes.length} of 2)` : ""}</span></button>`;

  const suspended = async () => {
    const { data } = await api("/suspensions");
    if (!Array.isArray(data)) return;
    $("locked").hidden = !data.length;
    $("suspended").replaceChildren(...data.map((s: any) => {
      const row = document.createElement("article");
      row.className = "comment";
      row.innerHTML = `<div class="comment-body">
        <div class="comment-top"><span>${personLink(s.name, s.nick)}</span><span class="quiet">${s.until ? "Until " + date(s.until) : "Until lifted"}${s.by ? " by " + esc(s.by) : ""}${links(s.links)}${s.blocked ? " · Connection blocked until " + date(s.blocked) : ""}</span></div>
        <div class="program-do">${voteButton("lift", "Lift", s.lift)}${s.until ? voteButton("forever", "Until lifted", s.forever) : ""}</div>
      </div>`;
      row.querySelector<HTMLElement>(".program-do")!.onclick = async e => {
        const b = (e.target as Element).closest<HTMLButtonElement>(".btn");
        if (b && await send(b, () => api(`/suspensions/${encodeURIComponent(s.id)}`, { action: b.value, yes: b.ariaPressed !== "true" }))) await suspended();
      };
      talk(row, "person", s.id, s.notes);
      return row;
    }));
  };
  const newPeople = async () => {
    const { data } = await api("/new-people");
    if (!Array.isArray(data)) return;
    $("new-box").hidden = !data.length;
    $("new-people").replaceChildren(...data.map((p: any) => {
      const row = document.createElement("article");
      row.className = "comment";
      row.innerHTML = `<div class="comment-body">
        <div class="comment-top"><span>${personLink(p.name, p.nick)}</span><span class="quiet">Joined ${ago(new Date(p.joined))} · ${p.programs} ${p.programs === 1 ? "program" : "programs"}</span></div>
        <div class="program-do"><button class="btn btn-second can-load"><span>Approve</span></button></div>
      </div>`;
      const b = row.querySelector("button")!;
      b.onclick = async () => { if (await send(b, () => api(`/new-people/${encodeURIComponent(p.id)}`, {}))) await newPeople(); };
      return row;
    }));
  };
  if (me.moderator) { suspended(); usernames(); newPeople(); }

  for (const r of Array.isArray(data) ? data : []) {
    const row: HTMLElement = $("list").appendChild(document.createElement("article"));
    row.className = "comment";
    row.innerHTML = `<div class="comment-body">
      <div class="comment-top"><span>${r.gone || r.deleted ? `Already gone${r.by ? `, by ${personLink(r.by, r.byNick)}` : ""}` : what(r)}</span>
        <span class="quiet">${r.count} ${r.kind === "site" ? "request" : "report"}${r.count === 1 ? "" : "s"} · ${ago(new Date(r.last))}${r.saved ? " · Copy saved" : ""}${r.held ? " · Hidden" : ""}${links(r.links)}${r.kind === "site" && r.votes.length >= 2 ? " · Approved, not added yet" : ""}</span></div>
      <p class="said"></p>
      <ul class="quiet">${r.said.map((s: any) => `<li><b>${esc(s.reason)}</b>${s.details ? ": " + esc(s.details) : ""}</li>`).join("")}</ul>
      <div class="program-do">
        ${r.gone || r.deleted || r.kind === "site" ? "" : `<button class="btn btn-danger can-load" value="remove"><span>${removeWord[r.kind]}</span></button>`}
        ${r.kind === "person" && !r.gone ? `${voteButton("account", "Delete Account", r.votes, "btn-danger")}<button class="btn btn-second can-load" value="name"><span>Reset Username</span></button>` : ""}
        ${r.kind === "site" || ((r.gone || r.deleted) && !r.by) ? "" : `<button class="btn btn-second can-load" value="suspend"><span>Suspend</span></button>`}
        ${r.kind === "site" ? voteButton("allow", "Allow", r.votes) : ""}
        <button class="btn btn-second can-load" value="keep"><span>${r.gone || r.deleted || r.kind === "site" ? "Close" : "Keep It"}</span></button>
      </div>
    </div>`;
    const said = row.querySelector<HTMLElement>(".said")!;
    said.textContent = r.text ?? "";
    said.hidden = !r.text;
    if (r.kind === "program" && r.pictures) row.querySelector(".program-do")!.before(covered(`/reports/program/${encodeURIComponent(r.target)}/pictures`));
    talk(row, r.kind, r.target, r.notes);
    row.querySelector<HTMLElement>(".program-do")!.onclick = async e => {
      const b = (e.target as Element).closest<HTMLButtonElement>(".btn");
      if (!b) return;
      if (b.value === "allow" || b.value === "account" && b.ariaPressed === "true") {
        const yes = b.ariaPressed !== "true";
        if (await send(b, () => b.value === "allow" ? api(`/sites/${encodeURIComponent(r.target)}/vote`, { yes }) : api(`/reports/person/${encodeURIComponent(r.target)}`, { remove: "account", yes }))) again();
        return;
      }
      const remove = ["account", "name"].includes(b.value) ? b.value : b.value === "remove", only = b.value === "suspend";
      const answer = (more = {}) => api(`/reports/${r.kind}/${encodeURIComponent(r.target)}`, { remove, ...more });
      let did: any;
      if (b.value === "keep") did = (await send(b, answer))?.data;
      else {
        const question = only ? `Suspend ${r.kind === "person" ? r.name ?? r.by : r.by}?` : remove === "account" ? `${r.votes.length ? "Delete" : "Vote to Delete"} ${r.name}'s account and everything they made? You can't undo this.`
          : remove === "name" ? `Give ${r.name} a random username?` : r.kind === "person" ? `Clear ${r.name}'s nickname, picture, banner and bio?` : `Delete This ${r.kind} for everyone? You can't undo this.`;
        const word = only ? "Suspend" : remove === "account" ? r.votes.length ? "Delete Account" : "Vote" : remove === "name" ? "Reset Username" : removeWord[r.kind]!;
        const gone = remove === "account" && r.votes.length > 0; // so there's nobody to suspend
        await ask(`<p>${esc(question)}</p>
          ${gone ? "" : `<label>Suspend them <select name="suspend" ${only ? "required" : ""}><option value="">${only ? "" : "No"}</option><option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="0">Until lifted (2 votes)</option></select></label>
          <label><input type="checkbox" name="block"> Block new accounts from their connection</label>`}
          ${r.gone || r.deleted ? "" : `<label><input type="checkbox" name="copy"> Save a locked copy</label>`}${buttons(word, "btn-danger")}`, { save: async get => {
          if (get("block") && !get("suspend")) return "Pick how long to suspend them.";
          const { data, error } = await answer({ copy: !!get("copy"), ...get("suspend") && { suspend: +get("suspend"), block: !!get("block") } });
          if (!error) did = data;
          return error;
        } });
      }
      if (!did) return;
      if (did.blocked === false) tell("There's no connection to block. They aren't signed in anywhere.", "caution");
      if (did.waiting) return again();
      row.remove();
      void getMe().then(me => showHeader(me));
      suspended();
      if (!$("list").children.length) $("list").innerHTML = nothing;
    };
  }
};
