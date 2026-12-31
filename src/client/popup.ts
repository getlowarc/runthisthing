// Every popup on the site
import { urgent } from "../reasons.ts";
import { esc, icon, toSignIn } from "./page.ts";
import { onSend, send, type Get } from "./send.ts";
import { gone } from "./tell.ts";
import { onLeave } from "./visit.ts";

/** On phones they slide up from the bottom, with this on top. Drag it down to close, or press the X */
function addTop(box: HTMLDialogElement) {
  const bar = document.createElement("div"), title = box.querySelector("form > h2, .post-form > h2, .pick-top");
  title?.classList.add("ask-title"); // it's in the bar instead
  bar.className = "ask-top";
  bar.innerHTML = `<b>${esc(title?.textContent?.trim() ?? "")}</b><button type="button" class="btn btn-icon" aria-label="Close">${icon("x")}</button>`;
  bar.querySelector("button")!.onclick = () => box.requestClose();
  let from: PointerEvent | undefined;
  bar.onpointerdown = e => {
    if ((e.target as Element).closest("button")) return;
    from = e;
    bar.setPointerCapture(e.pointerId);
  };
  bar.onpointermove = e => { if (from) Object.assign(box.style, { transition: "none", translate: `0 ${Math.max(0, e.clientY - from.clientY)}px` }); };
  bar.onpointerup = bar.onpointercancel = e => {
    if (!from) return;
    const far = e.clientY - from.clientY, speed = far / (e.timeStamp - from.timeStamp);
    from = undefined;
    box.style.transition = box.style.translate = ""; // it slides back, or the rest of the way down
    if (e.type === "pointerup" && (far > 100 || far > 24 && speed > .5)) box.requestClose();
  };
  box.prepend(bar);
}

/** A phone's keyboard goes over the page, so this keeps the popup on top of it */
function stayAboveKeys(box: HTMLDialogElement) {
  const view = visualViewport!, stop = new AbortController();
  const fit = () => {
    const zoomed = view.scale > 1.01;
    box.style.setProperty("--keys", zoomed ? "0px" : Math.max(0, innerHeight - view.height - view.offsetTop) + "px");
    box.style.setProperty("--room", zoomed ? "100dvh" : view.height + "px");
  };
  view.addEventListener("resize", () => {
    fit();
    if (box.contains(document.activeElement)) document.activeElement!.scrollIntoView({ block: "nearest" });
  }, stop);
  view.addEventListener("scroll", fit, stop);
  box.addEventListener("close", () => stop.abort());
  onLeave(() => stop.abort());
  fit();
}

/** Opens one with whatever fill puts in it. Gives back true if it closed with yes */
export function popup(fill: (box: HTMLDialogElement) => void, wide = false) {
  const box = document.createElement("dialog");
  box.className = wide ? "ask is-wide" : "ask";
  fill(box);
  box.ariaLabel = box.querySelector("h2, p, legend, label")?.textContent?.trim() ?? "";
  addTop(box);
  // clicking outside closes it, same as Escape. Not if you started inside, like when you're selecting text
  const outside = (e: MouseEvent) => { const r = box.getBoundingClientRect(); return e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
  let began = false;
  box.onpointerdown = e => { began = outside(e); };
  box.onclick = e => { if (began && outside(e)) box.requestClose(); };
  document.body.append(box);
  stayAboveKeys(box);
  box.showModal();
  onLeave(() => box.remove());
  return new Promise<boolean>(done => box.onclose = () => {
    box.id = ""; // so the next one doesn't think this is still open
    done(box.returnValue === "yes");
    gone(box);
  });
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

export const askSignIn = async () => { if (await sure("You need to sign in first.", "Sign In", { kind: "btn-main" })) toSignIn(); };

/** Saying yes or no to an invite. Later leaves it there. answer gives back what went wrong, and this gives back what they picked */
export const askInvite = async (question: string, word: string, answer: (yes: boolean) => Promise<string | void>) => {
  let no = false;
  const done = await ask(`<p>${esc(question)}</p>${buttons(word, "btn-main", "Later", `<button type="button" class="btn btn-second can-load" id="decline"><span>Decline</span></button>`)}`, {
    save: () => answer(true),
    fill: box => {
      const b = box.querySelector<HTMLButtonElement>("#decline")!;
      b.onclick = async () => { if (await send(b, async () => ({ error: await answer(false) || "" }))) { no = true; box.close("yes"); } };
    },
  });
  return done && (no ? "no" : "yes");
};

/** Whether anyone can join a team, or they ask first */
export const joinPicks = (open = false) => `<fieldset><legend>Who Can Join</legend>${["Open", "Private"].map((word, i) =>
  `<label><input type="radio" name="open" value="${i ? "" : "1"}" ${open === !i ? "checked" : ""}>${word}</label>`).join("")}</fieldset>`;

const usual = ["Mean or bullying", "Spam", "Shares personal information", "Not appropriate", ...urgent, "Something else"];
/** onReport gives back what went wrong */
export const askReport = (thing: string, by: string, onReport: (reason: string, details: string) => Promise<string | void>, reasons = usual) => ask(`<fieldset><legend>What's wrong with ${thing === "profile" ? `${esc(by)}'s profile` : thing === "team" ? esc(by) : `this ${thing} by ${esc(by)}`}?</legend>
      ${reasons.map(r => `<label><input type="radio" name="reason" value="${r}" required>${r}</label>`).join("")}</fieldset>
    <label>Anything else we should know? <textarea name="details" rows="2" maxlength="500"></textarea></label>
    <p class="quiet">${esc(by)} won't be told it was you.</p>${buttons("Report", "btn-danger")}`, { save: get => onReport(get("reason"), get("details")) });
