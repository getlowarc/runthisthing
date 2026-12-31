// Every menu on the site. The browser does Escape, clicking away and clicking the button again
import { onLeave } from "./visit.ts";

export type Item = [word: string, go: () => void];
type Spot = HTMLButtonElement | { x: number; y: number };

const spots = new WeakMap<Element, Spot>(); // only for the ones openMenu made
let open: HTMLElement | undefined, since = 0;
let held = false, onLetGo: (() => void) | undefined;
export const isMenuOpen = () => !!open;

/** Opens one under a button, or where you right-clicked. For a button, call it while it's being clicked */
export function openMenu(at: Spot, items: Item[]) {
  const button = at instanceof HTMLElement ? at : undefined;
  if (button?.popoverTargetElement) return; // already open, so this click closes it
  const menu = document.createElement("div");
  menu.className = "menu";
  menu.popover = "auto";
  menu.role = "menu";
  for (const [word, go] of items) {
    const item = menu.appendChild(document.createElement("button"));
    item.className = "btn";
    item.role = "menuitem";
    item.onclick = go;
    item.appendChild(document.createElement("span")).textContent = word;
  }
  spots.set(menu, at);
  document.body.append(menu);
  onLeave(() => menu.remove());
  if (button) button.popoverTargetElement = menu;
  else if (held) onLetGo = () => menu.isConnected && menu.showPopover(); // on a Mac, letting go of the right click would close it
  else menu.showPopover();
}

/** Html for a button and its menu. button is the rest of its tag and what's in it. One inside another's items opens beside it */
export const withMenu = (id: string, button: string, items: string, kind = "") =>
  `<button type="button" id="${id}" popovertarget="${id}-menu" ${button}</button><div class="menu ${kind}" id="${id}-menu" popover>${items}</div>`;

const spotOf = (menu: HTMLElement) => spots.get(menu) ?? document.querySelector(`[popovertarget="${menu.id}"]`)!;

function place(menu: HTMLElement) {
  const at = spotOf(menu), { clientWidth, clientHeight } = document.documentElement;
  const r = at instanceof Element ? at.getBoundingClientRect() : undefined, { offsetWidth: w, offsetHeight: h } = menu;
  let { x, y } = r ? { x: r.right - w, y: r.bottom + 4 } : at as { x: number; y: number };
  const around = (at as Element).closest?.(".menu")?.getBoundingClientRect();
  if (around) {
    x = around.left - w - 4;
    if (x < 8 && around.right + w + 4 <= clientWidth - 8) x = around.right + 4;
    y = r!.top - 5; // its first row lines up with the button
  } else if (r && y + h > clientHeight - 8 && r.top - h - 4 >= 8) y = r.top - h - 4;
  menu.style.left = Math.max(8, Math.min(x, clientWidth - w - 8)) + "px";
  menu.style.top = Math.max(8, Math.min(y, clientHeight - h - 8)) + "px";
}

if (globalThis.document) { // the docs test runs without a page
  addEventListener("pointerdown", () => { held = true; }, true);
  for (const up of ["pointerup", "pointercancel", "keydown"]) addEventListener(up, () => {
    held = false;
    if (onLetGo) setTimeout(onLetGo);
    onLetGo = undefined;
  }, true);
  addEventListener("beforetoggle", e => {
    const menu = e.target as HTMLElement;
    if (!menu.matches(".menu")) return;
    if ((e as ToggleEvent).newState !== "open") {
      // the browser only gives your place back for the outside one
      if (menu.parentElement?.closest(".menu") && menu.contains(document.activeElement)) (spotOf(menu) as HTMLElement).focus({ preventScroll: true });
      return;
    }
    menu.style.visibility = "hidden"; // until it's in the right place
    const at = spotOf(menu);
    if (at instanceof HTMLElement) at.focus({ preventScroll: true }); // Safari doesn't do it for a click, and this is where you go back to
  }, true);
  addEventListener("toggle", e => {
    const menu = e.target as HTMLElement;
    if (!menu.matches(".menu")) return;
    if ((e as ToggleEvent).newState === "open") {
      open = menu;
      since = performance.now();
      place(menu);
      menu.style.visibility = "";
      choices(".btn")[0]?.focus({ preventScroll: true });
    } else {
      if (open === menu) open = menu.parentElement?.closest<HTMLElement>(".menu:popover-open") ?? undefined;
      if (spots.has(menu)) menu.remove();
    }
  }, true);
  const innerOf = (item?: Element | null) => (item as HTMLButtonElement | null | undefined)?.popoverTargetElement as HTMLElement | null | undefined;
  const choices = (kind = "a, button") => [...open!.querySelectorAll<HTMLElement>(kind)].filter(b => !b.matches(":disabled") && b.getClientRects().length);
  const close = () => document.querySelector<HTMLElement>(".menu:popover-open")?.hidePopover(); // the outside one, and that closes the ones in it
  // before the button does its thing, so a popup it opens gives your place back after
  addEventListener("click", e => {
    const item = (e.target as Element).closest<HTMLElement>(".menu :is(a, .btn)");
    item?.focus(); // Safari again
    const inner = innerOf(item);
    if (item && !inner) close();
    else if (inner?.matches(":popover-open")) e.preventDefault(); // pointing at it already opened it
  }, true);
  // a mouse only has to point at it. It waits a moment, so cutting across another row on the way there doesn't close it
  let pointing = 0;
  addEventListener("pointerover", e => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(pointing);
    const item = (e.target as Element).closest<HTMLElement>(".menu .btn"), menu = item?.closest(".menu"), inner = innerOf(item);
    if (item) pointing = window.setTimeout(() => {
      if (!menu!.matches(":popover-open") || inner?.matches(":popover-open")) return;
      menu!.querySelector<HTMLElement>(".menu:popover-open")?.hidePopover();
      inner?.showPopover();
    }, 120);
  });
  // clicking its button can fold up the box you were in. At the bottom that moves the page, so it follows its button instead
  addEventListener("scroll", () => {
    const { scrollTop, clientHeight, scrollHeight } = document.documentElement;
    if (open && performance.now() - since < 200 && scrollTop + clientHeight > scrollHeight - 2) place(open);
    else close();
  }, { passive: true });
  addEventListener("resize", close);
  addEventListener("keydown", e => {
    const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (open && /^Arrow(Left|Right)$/.test(e.key)) {
      const inner = open.contains(document.activeElement) && innerOf(document.activeElement);
      if (inner) inner.showPopover();
      else if (open.parentElement?.closest(".menu")) open.hidePopover();
      else return;
      return e.preventDefault();
    }
    if (!open || !way) return;
    e.preventDefault();
    const all = choices(), now = all.indexOf(document.activeElement as HTMLElement);
    all.at(now < 0 && way < 0 ? -1 : (now + way) % all.length)?.focus();
  });
}
