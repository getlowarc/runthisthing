// The box with someone's picture, name and bio when you point at their picture
import { api } from "../account/account.ts";
import { avatar, esc, personLink } from "../page.ts";
import { onLeave } from "../visit.ts";

const box = Object.assign(document.createElement("div"), { className: "who", popover: "manual" });
let timer = 0, on: HTMLElement | undefined;
const close = () => {
  clearTimeout(timer);
  on = undefined;
  box.remove();
};

async function open(at: HTMLElement) {
  close();
  on = at;
  onLeave(close);
  const { data: p, error } = await api(`/people/${at.dataset.who}/card`);
  if (error || on !== at || !at.isConnected) return;
  box.innerHTML = `${avatar(p.nick || p.name, p.img)}<div><div class="who-name">${personLink(p.name, p.nick, "", p.effect)}</div>${p.online ? `<span class="quiet">Online</span>` : ""}${p.bio ? `<p>${esc(p.bio)}</p>` : ""}</div>`;
  document.body.append(box);
  box.showPopover();
  const { left, top, bottom, width } = at.getBoundingClientRect(), under = top < box.offsetHeight + 18;
  const x = Math.max(8, Math.min(left - 16, document.documentElement.clientWidth - box.offsetWidth - 8));
  box.classList.toggle("is-under", under);
  box.style.left = x + "px";
  box.style.top = (under ? bottom + 10 : top - box.offsetHeight - 10) + "px";
  box.style.setProperty("--tip", left + width / 2 - x + "px");
}

addEventListener("pointerover", e => {
  if (e.pointerType !== "mouse") return;
  const to = e.target as Element, at = to.closest<HTMLElement>("[data-who]");
  clearTimeout(timer);
  if (box.contains(to) || at && at === on) return;
  if (at && !at.closest("details[open]")) timer = window.setTimeout(open, 300, at);
  else if (on) timer = window.setTimeout(close, 200); // long enough to reach the box
});
addEventListener("click", close);
addEventListener("scroll", close, true);
addEventListener("keydown", e => { if (e.key === "Escape") close(); });
