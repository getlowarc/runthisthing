// Every message on the site. They show in the bottom right corner, one at a time
import { bell, check, circleX, info, warning, x } from "./icons.ts";
import { onLeave } from "./visit.ts";

// how many seconds each kind stays. 0 is until you close it or go to another page
const kinds = { good: [check, 5], info: [info, 10], caution: [warning, 0], bad: [circleX, 0], note: [bell, 8] } as const;
type More = { seconds?: number; word?: string; go?: () => void };

/** Takes something down once it's done sliding away */
export const gone = (box: Element) => void Promise.allSettled(box.getAnimations().map(a => a.finished)).then(() => box.remove());

/** Gives back true if there was something to say. Nothing to say takes down the last one of that kind. word and go add a button.
 *  A note's words are html, see notes.ts */
export function tell(words = "", kind: keyof typeof kinds = "bad", { seconds = kinds[kind][1], word = "", go }: More = {}) {
  document.querySelector(words ? ".toast" : ".toast-" + kind)?.remove();
  if (!words) return false;
  const box = document.createElement("div"), close = () => { if (box.matches(":popover-open")) box.hidePopover(); gone(box); };
  box.className = "toast toast-" + kind;
  box.popover = "manual"; // shows above everything
  box.role = kind === "bad" || kind === "caution" ? "alert" : "status";
  box.innerHTML = `${kinds[kind][0]}<div><span></span>${word && ` <button type="button" class="link">${word}</button>`}</div><button type="button" class="btn btn-icon" aria-label="Close">${x}</button>`;
  box.querySelector("span")![kind === "note" ? "innerHTML" : "textContent"] = words;
  if (kind === "note") box.onclick = e => { if ((e.target as Element).closest("a")) close(); };
  box.querySelector<HTMLElement>(".btn")!.onclick = close;
  if (go) box.querySelector<HTMLElement>(".link")!.onclick = () => { close(); go(); };
  ([...document.querySelectorAll("dialog:modal")].at(-1) ?? document.body).append(box); // you can't click anything outside an open dialog
  box.showPopover();
  let pointing = false; // only if you moved onto it, not if your mouse was already there
  box.onpointermove = () => pointing = true;
  box.onpointerleave = () => pointing = false;
  const wait = () => void setTimeout(() => pointing || box.matches(":focus-within") ? wait() : close(), seconds * 1000);
  if (seconds) wait();
  else onLeave(close);
  return true;
}

/** For codes */
export const copy = (text: string) => navigator.clipboard.writeText(text).then(() => tell("Copied.", "good"), () => tell("Your browser didn't let us copy it."));
export const copyLink = (link: string) => navigator.clipboard.writeText(link).then(() => tell("Link copied.", "good"), () => tell("Your browser didn't let us copy the link."));
