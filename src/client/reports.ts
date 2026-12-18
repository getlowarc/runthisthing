// The Reports page, for moderators
import { api } from "./account/account.ts";
import type { Swap } from "./app.ts";
import { $, ago, esc, getMe, icon, leave, personLink } from "./page.ts";
import { again } from "./visit.ts";

export default async (swap: Swap) => {
  const [me, { data, error }] = await Promise.all([getMe(), api("/reports")]);
  if (!me.name) await leave("/account?next=/reports");
  swap(me);

  const nothing = `<p class="quiet">No reports.</p>`;
  if (error) $("list").textContent = error;
  else if (!data.length) $("list").innerHTML = nothing;

  const what = (r: any) => (({
    comment: () => `Comment by ${personLink(r.by ?? "", r.byNick)} on <a href="${r.onProgram ? `/program?${r.onProgram}&discussion` : "/"}#comment-${r.target}">${r.onProgram ? "a program" : "a post"}</a>`,
    post: () => `<a href="/#post-${r.target}">Post</a> by ${personLink(r.by, r.byNick)}`,
    program: () => `<a href="/program?${r.target}">${esc(r.name)}</a> by ${personLink(r.by, r.byNick)}`,
    person: () => `Profile of ${personLink(r.name, r.nick)}`,
    team: () => `Team <a href="/team?${encodeURIComponent(r.name)}">${esc(r.name)}</a>${r.by ? ` led by ${personLink(r.by, r.byNick)}` : ""}`,
    suggestion: () => `<a href="/program?${r.suggestedTo}&suggestions&${r.target}">Suggestion</a> by ${personLink(r.by, r.byNick)}`,
    site: () => `Let programs load from <b>${esc(r.target)}</b>`,
  }) as Record<string, () => string>)[r.kind]!();
  const removeWord: Record<string, string> = { comment: "Delete", post: "Delete", program: "Delete", person: "Clear profile", team: "Delete", suggestion: "Delete" };

  // what moderators say to each other, loaded when you open it
  const talk = (row: HTMLElement, kind: string, target: string, count: number) => {
    const box = document.createElement("details"), at = `/notes/${kind}/${encodeURIComponent(target)}`;
    box.className = "talk";
    box.innerHTML = `<summary class="btn"><span>${icon("message-circle")}<span>Discussion${count ? " " + count : ""}</span></span></summary><div></div>
      <form><textarea name="text" rows="2" maxlength="2000" aria-label="Comment" required></textarea><button class="btn btn-second can-load"><span>Send</span></button></form><p class="account-error" role="alert"></p>`;
    const form = box.querySelector("form")!, b = form.querySelector("button")!, problem = box.querySelector("[role=alert]")!;
    const load = async () => {
      const { data, error } = await api(at);
      problem.textContent = error;
      if (error) return;
      box.querySelector("summary span span")!.textContent = "Discussion" + (data.length ? " " + data.length : "");
      box.querySelector("div")!.innerHTML = data.map((n: any) => `<div class="comment"><div class="comment-body"><div class="comment-top"><span>${n.by ? personLink(n.by, n.byNick) : "Deleted account"}</span><span class="quiet">${ago(new Date(n.created))}</span></div><p class="said">${esc(n.text)}</p></div></div>`).join("");
    };
    box.ontoggle = () => { if (box.open) void load(); };
    form.onsubmit = async e => {
      e.preventDefault();
      if (b.classList.contains("is-loading")) return;
      b.classList.add("is-loading");
      const { error } = await api(at, { text: form.text.value });
      b.classList.remove("is-loading");
      problem.textContent = error;
      if (!error) { form.reset(); await load(); }
    };
    row.querySelector(".comment-body")!.append(box);
  };

  const date = (n: number) => new Date(n).toLocaleDateString(undefined, { dateStyle: "long" });
  const usernames = async () => {
    const { data } = await api("/usernames");
    if (!Array.isArray(data)) return;
    $("usernames-box").hidden = !data.length;
    $("usernames").replaceChildren(...data.map((r: any) => {
      const row = document.createElement("article"), mine = r.votes.find((v: any) => v.name === me.name)?.yes;
      row.className = "comment";
      row.innerHTML = `<div class="comment-body">
        <div class="comment-top"><span>${personLink(r.by, r.byNick)} wants ${personLink(r.name, r.nick)}</span><span class="quiet">${ago(new Date(r.created))}</span></div>
        <p class="said">${esc(r.why)}</p>
        <ul class="quiet"><li>Last used ${date(r.used)}</li><li>Joined ${date(r.joined)}</li><li>${r.programs} ${r.programs === 1 ? "program" : "programs"}</li>${r.votes.map((v: any) => `<li><b>${v.yes ? "Yes" : "No"}</b>: ${esc(v.name)}</li>`).join("")}</ul>
        ${r.ready ? `<p>Changes hands after ${date(r.ready)}</p>` : `<div class="program-do">${[["yes", "Yes", 1], ["no", "No", 0]].map(([value, word, n]) => `<button class="btn btn-second can-load${mine === n ? " is-selected" : ""}" value="${value}" aria-pressed="${mine === n}"><span>${word}</span></button>`).join("")}</div>`}
        <p class="account-error" role="alert"></p>
      </div>`;
      if (!r.ready) row.querySelector<HTMLElement>(".program-do")!.onclick = async e => {
        const b = (e.target as Element).closest<HTMLButtonElement>(".btn");
        if (!b || row.querySelector(".is-loading")) return;
        b.classList.add("is-loading");
        const { error } = await api(`/usernames/${r.id}/vote`, { yes: b.value === "yes" });
        b.classList.remove("is-loading");
        if (error) row.querySelector("[role=alert]")!.textContent = error;
        else await usernames();
      };
      talk(row, "username", String(r.id), r.notes);
      return row;
    }));
  };

  /** A button for something that takes 2 moderators. Pressing it again takes your vote back */
  const voteButton = (value: string, word: string, votes: string[], kind = "btn-second") => `<button class="btn ${kind} can-load${votes.includes(me.name!) ? " is-selected" : ""}" value="${value}" aria-pressed="${votes.includes(me.name!)}"${votes.length ? ` title="${votes.join(", ")}"` : ""}><span>${word}${votes.length ? ` (${votes.length} of 2)` : ""}</span></button>`;

  const suspended = async () => {
    const { data } = await api("/suspensions");
    if (!Array.isArray(data)) return;
    $("locked").hidden = !data.length;
    $("suspended").replaceChildren(...data.map((s: any) => {
      const row = document.createElement("article");
      row.className = "comment";
      row.innerHTML = `<div class="comment-body">
        <div class="comment-top"><span>${personLink(s.name, s.nick)}</span><span class="quiet">${s.until ? "Until " + date(s.until) : "Until lifted"}${s.by ? " by " + esc(s.by) : ""}</span></div>
        <div class="program-do">${voteButton("lift", "Lift", s.lift)}${s.until ? voteButton("forever", "Until lifted", s.forever) : ""}</div>
        <p class="account-error" role="alert"></p>
      </div>`;
      row.querySelector<HTMLElement>(".program-do")!.onclick = async e => {
        const b = (e.target as Element).closest<HTMLButtonElement>(".btn");
        if (!b || row.querySelector(".is-loading")) return;
        b.classList.add("is-loading");
        const { error } = await api(`/suspensions/${encodeURIComponent(s.id)}`, { action: b.value, yes: b.ariaPressed !== "true" });
        b.classList.remove("is-loading");
        if (error) row.querySelector("[role=alert]")!.textContent = error;
        else await suspended();
      };
      talk(row, "person", s.id, s.notes);
      return row;
    }));
  };
  if (me.moderator) { suspended(); usernames(); }

  for (const r of Array.isArray(data) ? data : []) {
    const row: HTMLElement = $("list").appendChild(document.createElement("article"));
    row.className = "comment";
    row.innerHTML = `<div class="comment-body">
      <div class="comment-top"><span>${r.gone || r.deleted ? `Already gone${r.by ? `, by ${personLink(r.by, r.byNick)}` : ""}` : what(r)}</span>
        <span class="quiet">${r.count} ${r.kind === "site" ? "request" : "report"}${r.count === 1 ? "" : "s"} · ${ago(new Date(r.last))}${r.saved ? " · Copy saved" : ""}${r.kind === "site" && r.votes.length >= 2 ? " · Approved, not added yet" : ""}</span></div>
      <p class="said"></p>
      <ul class="quiet">${r.said.map((s: any) => `<li><b>${esc(s.reason)}</b>${s.details ? ": " + esc(s.details) : ""}</li>`).join("")}</ul>
      <div class="program-do">
        ${r.gone || r.deleted || r.kind === "site" ? "" : `<button class="btn btn-danger can-load" value="remove"><span>${removeWord[r.kind]}</span></button>`}
        ${r.kind === "person" && !r.gone ? `${voteButton("account", "Delete account", r.votes, "btn-danger")}<button class="btn btn-second can-load" value="name"><span>Reset username</span></button>` : ""}
        ${r.kind === "site" || ((r.gone || r.deleted) && !r.by) ? "" : `<button class="btn btn-second can-load" value="suspend"><span>Suspend</span></button>`}
        ${r.kind === "site" ? voteButton("allow", "Allow", r.votes) : ""}
        <button class="btn btn-second can-load" value="keep"><span>${r.gone || r.deleted || r.kind === "site" ? "Close" : "Keep it"}</span></button>
      </div>
      <p class="account-error" role="alert"></p>
    </div>`;
    const said = row.querySelector<HTMLElement>(".said")!;
    said.textContent = r.text ?? "";
    said.hidden = !r.text;
    talk(row, r.kind, r.target, r.notes);
    row.querySelector<HTMLElement>(".program-do")!.onclick = async e => {
      const b = (e.target as Element).closest<HTMLButtonElement>(".btn");
      if (!b || b.classList.contains("is-loading")) return;
      if (b.value === "allow" || b.value === "account" && b.ariaPressed === "true") {
        b.classList.add("is-loading");
        const yes = b.ariaPressed !== "true";
        const { error } = await (b.value === "allow" ? api(`/sites/${encodeURIComponent(r.target)}/vote`, { yes }) : api(`/reports/person/${encodeURIComponent(r.target)}`, { remove: "account", yes }));
        if (!error) return again();
        b.classList.remove("is-loading");
        row.querySelector("[role=alert]")!.textContent = error;
        return;
      }
      const remove = ["account", "name"].includes(b.value) ? b.value : b.value === "remove", only = b.value === "suspend", form = $("sure").querySelector("form"), send: Record<string, unknown> = { remove };
      if (b.value !== "keep") {
        $("sure-text").textContent = only ? `Suspend ${r.kind === "person" ? r.name ?? r.by : r.by}?` : remove === "account" ? `${r.votes.length ? "Delete" : "Vote to delete"} ${r.name}'s account and everything they made? You can't undo this.`
          : remove === "name" ? `Give ${r.name} a random username?` : r.kind === "person" ? `Clear ${r.name}'s nickname, picture, banner and bio?` : `Delete this ${r.kind} for everyone? You can't undo this.`;
        $("sure-do").textContent = only ? "Suspend" : remove === "account" ? r.votes.length ? "Delete account" : "Vote" : remove === "name" ? "Reset username" : removeWord[r.kind];
        form.reset();
        form.suspend.required = only;
        form.suspend.options[0].text = only ? "" : "No";
        $("length").hidden = remove === "account" && r.votes.length > 0; // it's about to be gone
        $("copy").hidden = !!(r.gone || r.deleted);
        $("sure").returnValue = "";
        $("sure").showModal();
        const yes = await new Promise(done => $("sure").onclose = () => done($("sure").returnValue === "yes"));
        if (!yes) return;
        if (form.suspend.value) send.suspend = +form.suspend.value;
        send.copy = form.copy.checked;
      }
      b.classList.add("is-loading");
      const { data: did, error } = await api(`/reports/${r.kind}/${encodeURIComponent(r.target)}`, send);
      b.classList.remove("is-loading");
      if (error) row.querySelector("[role=alert]")!.textContent = error;
      else if (did.waiting) return again();
      else { row.remove(); suspended(); }
      if (!$("list").children.length) $("list").innerHTML = nothing;
    };
  }
};
