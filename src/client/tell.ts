// Every message on the site. They show in the bottom right corner, one at a time
import { check, circleX, info, warning, x } from "./icons.ts";
import { onLeave } from "./visit.ts";

// how many seconds each kind stays. 0 is until you close it or go to another page
const kinds = { good: [check, 5], info: [info, 10], caution: [warning, 0], bad: [circleX, 0] } as const;
type More = { seconds?: number; word?: string; go?: () => void };

/** Gives back true if there was something to say. Nothing to say takes down the last one of that kind. word and go add a button */
export function tell(words = "", kind: keyof typeof kinds = "bad", { seconds = kinds[kind][1], word = "", go }: More = {}) {
  document.querySelector(words ? ".toast" : ".toast-" + kind)?.remove();
  if (!words) return false;
  const box = document.createElement("div"), close = () => box.remove();
  box.className = "toast toast-" + kind;
  box.popover = "manual"; // shows above everything
  box.role = kind === "bad" || kind === "caution" ? "alert" : "status";
  box.innerHTML = `${kinds[kind][0]}<div><span></span>${word && ` <button type="button" class="link">${word}</button>`}</div><button type="button" class="btn btn-icon" aria-label="Close">${x}</button>`;
  box.querySelector("span")!.textContent = words;
  box.querySelector<HTMLElement>(".btn")!.onclick = close;
  if (go) box.querySelector<HTMLElement>(".link")!.onclick = () => { close(); go(); };
  ([...document.querySelectorAll("dialog:modal")].at(-1) ?? document.body).append(box); // you can't click anything outside an open dialog
  box.showPopover();
  const wait = () => void setTimeout(() => box.matches(":hover, :focus-within") ? wait() : close(), seconds * 1000);
  if (seconds) wait();
  else onLeave(close);
  return true;
}

export const copyLink = (link: string) => navigator.clipboard.writeText(link).then(() => tell("Link copied.", "good"), () => tell("Your browser didn't let us copy the link."));
