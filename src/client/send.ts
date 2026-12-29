// Everything that gets sent: the button says Loading, can't be pressed twice, and a problem shows as a toast
import { tell } from "./tell.ts";

type Said = { error?: string; kind?: "caution" };
export type Get = (name: string) => string;

/** Gives back what call did, but only if it worked. Buttons next to each other go one at a time */
export async function send<T extends Said>(b: Element, call: () => Promise<T | void>): Promise<T | undefined> {
  if ([...b.parentElement?.children ?? [b]].some(other => other.classList.contains("is-loading"))) return;
  tell("");
  b.classList.add("is-loading");
  try {
    const done = await call();
    return !done || tell(done.error, done.kind) ? undefined : done;
  } finally { b.classList.remove("is-loading"); }
}

/** The same for a form. then is for when it worked */
export const onSend = <T extends Said>(form: HTMLFormElement, call: (get: Get) => Promise<T | void>, then?: (done: T) => unknown) => {
  let failed = false;
  form.addEventListener("input", () => { if (failed) tell(""); failed = false; }); // it could be covering the button
  form.onsubmit = async e => {
    e.preventDefault();
    const b = e.submitter ?? [...form.elements].find(b => b.matches("button:not([type=button])")), got = new FormData(form);
    const done = b && await send(b, () => call(name => String(got.get(name) ?? "")));
    failed = !done;
    if (done) then?.(done);
  };
};

/** Shift+Enter sends, and Enter is a new line. Phones only have the button, since they press Shift by themselves to start a sentence */
export const sends = (e: KeyboardEvent) => e.key === "Enter" && e.shiftKey && !e.isComposing && !matchMedia("(pointer: coarse)").matches;

/** Goes to another page. It never finishes, so the button keeps loading until you're there */
export const goTo = (to: string) => (location.href = to, new Promise<never>(() => {}));
if (globalThis.window) addEventListener("pageshow", e => { if (e.persisted) for (const b of document.querySelectorAll(".btn.is-loading")) b.classList.remove("is-loading"); }); // the back button
