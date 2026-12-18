// Small pieces the program screens share
import type { api } from "../account/account.ts";
import { onLeave } from "../visit.ts";

export const make = (tag: string, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });
export const link = (text: string, href: string) => Object.assign(document.createElement("a"), { textContent: text, href });
/** A link to someone, with their username after the nickname */
export const person = (name: string, nick: string | undefined, href: string) => {
  const both = document.createDocumentFragment();
  both.append(link(nick || name, href), ...handle(name, nick));
  return both;
};
export const handle = (name: string, nick?: string) => nick && nick !== name ? [" ", make("span", "handle quiet", "@" + name)] : [];

export const button = (text: string, kind: string, onclick: () => void) => {
  const b = Object.assign(document.createElement("button"), { className: "btn can-load " + kind, onclick });
  b.append(make("span", "", text));
  return b;
};

export async function send(b: HTMLElement, call: () => ReturnType<typeof api>) {
  if (b.classList.contains("is-loading")) return;
  b.classList.add("is-loading");
  const done = await call();
  b.classList.remove("is-loading");
  return done;
}

/** A question on top of the page. fill puts people's words in, since they can't go in the html. Gives back nothing if they cancel */
export function ask(html: string, fill: (box: HTMLDialogElement) => void) {
  const box = document.createElement("dialog");
  box.className = "ask";
  box.innerHTML = `<form method="dialog">${html}</form>`;
  fill(box);
  document.body.append(box);
  box.showModal();
  onLeave(() => box.remove());
  return new Promise<HTMLDialogElement | undefined>(done => box.onclose = () => { box.remove(); done(box.returnValue === "yes" ? box : undefined); });
}
export const buttons = (word: string, kind: string) => `<button class="btn btn-second" formnovalidate value=""><span>Cancel</span></button><button class="btn ${kind}" value="yes"><span>${word}</span></button>`;
export const sure = (question: string, word: string) => ask(`<p class="ask-name"></p>${buttons(word, "btn-danger")}`, box => box.querySelector("p")!.textContent = question);
