// Every popup on the site
import { urgent } from "../reasons.ts";
import { esc } from "./page.ts";
import { onSend, type Get } from "./send.ts";
import { onLeave } from "./visit.ts";

/** Opens one with whatever fill puts in it. Gives back true if it closed with yes */
export function popup(fill: (box: HTMLDialogElement) => void, wide = false) {
  const box = document.createElement("dialog");
  box.className = wide ? "ask is-wide" : "ask";
  fill(box);
  box.ariaLabel = box.querySelector("h2, p, legend, label")?.textContent?.trim() ?? "";
  document.body.append(box);
  box.showModal();
  onLeave(() => box.remove());
  return new Promise<boolean>(done => box.onclose = () => { box.remove(); done(box.returnValue === "yes"); });
}

type More = { fill?: (box: HTMLDialogElement) => void; wide?: boolean; save?: (get: Get) => Promise<string | void> };

/** One with a form in it. Gives back nothing if they cancel. With save it stays open until that works. save gives back what went wrong */
export async function ask(html: string, { fill, wide, save }: More = {}) {
  let box!: HTMLDialogElement, sent: Promise<string | void> | undefined;
  const yes = await popup(made => {
    box = made;
    box.innerHTML = `<form method="dialog">${html}</form>`;
    fill?.(box);
    const form = box.querySelector("form")!;
    if (save) onSend(form, async get => ({ error: await (sent = save(name => get(name).trim())) || "" }), () => box.close("yes"));
  }, wide);
  return yes || sent && !await sent ? box : undefined; // it still counts if you closed it while it was sending
}

export const buttons = (word: string, kind = "btn-main", no = "Cancel", more = "") => `<button type="button" class="btn btn-second" onclick="this.closest('dialog').close()"><span>${no}</span></button>${more}<button class="btn ${kind} can-load" value="yes"><span>${word}</span></button>`;
/** With save it does it before it closes */
export const sure = (question: string, word: string, { kind = "btn-danger", no, save }: { kind?: string; no?: string; save?: More["save"] } = {}) => ask(`<p>${esc(question)}</p>${buttons(word, kind, no)}`, { save });

const usual = ["Mean or bullying", "Spam", "Shares personal information", "Not appropriate", ...urgent, "Something else"];
/** onReport gives back what went wrong */
export const askReport = (thing: string, by: string, onReport: (reason: string, details: string) => Promise<string | void>, reasons = usual) => ask(`<fieldset><legend>What's wrong with ${thing === "profile" ? `${esc(by)}'s profile` : thing === "team" ? esc(by) : `this ${thing} by ${esc(by)}`}?</legend>
      ${reasons.map(r => `<label><input type="radio" name="reason" value="${r}" required>${r}</label>`).join("")}</fieldset>
    <label>Anything else we should know? <textarea name="details" rows="2" maxlength="500"></textarea></label>
    <p class="quiet">${esc(by)} won't be told it was you.</p>${buttons("Report", "btn-danger")}`, { save: get => onReport(get("reason"), get("details")) });
