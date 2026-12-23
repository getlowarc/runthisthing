// A popup with a search box where you pick some of what it finds
import { icon } from "./page.ts";
import { ask } from "./popup.ts";
import { tell } from "./tell.ts";

/** find gives back the html for each one, by id. draw gets whether it's picked. save gives back what went wrong */
export const pickSome = <T>({ title, search, word, kind, none, find, draw, save }: {
  title: string; search: string; word: string; kind: string; none: string;
  find: (q: string) => Map<string, T> | Promise<Map<string, T>>; draw: (one: T, picked: boolean) => string; save: (ids: string[]) => Promise<string | void>;
}) => {
  const picked = new Set<string>();
  return ask(`<div class="pick-top"><h2>${title}</h2><button type="button" class="btn btn-icon" aria-label="Close" onclick="this.closest('dialog').close()">${icon("x")}</button></div>
    <div class="pick-bar"><div class="search">${icon("search")}<input type="search" placeholder="${search}" aria-label="${search}" autocomplete="off"></div>
      <button class="btn btn-main can-load" value="yes" disabled><span>${icon(kind === "cards" ? "plus" : "user-plus")}<span class="pick-word">${word}</span></span></button></div>
    <div class="pick-list ${kind}" role="group" aria-label="${title}"></div>`, {
    save: () => save([...picked]),
    fill: box => {
      box.classList.add("is-picks");
      const input = box.querySelector("input")!, list = box.querySelector<HTMLElement>(".pick-list")!, go = box.querySelector<HTMLButtonElement>("[value=yes]")!;
      let ids: string[] = [], timer: ReturnType<typeof setTimeout> | undefined, latest = 0;
      const show = async () => {
        const mine = ++latest, found = await find(input.value.trim().replace(/^@/, ""));
        if (mine !== latest || !box.isConnected) return;
        ids = [...found.keys()];
        list.innerHTML = [...found].map(([id, one]) => draw(one, picked.has(id))).join("") || `<p class="none">${none}</p>`;
      };
      input.oninput = () => { clearTimeout(timer); timer = setTimeout(show, 200); };
      input.onkeydown = e => { if (e.key === "Enter") e.preventDefault(); }; // you're still looking
      list.onclick = e => {
        const one = [...list.children].find(c => c.contains(e.target as Element)), id = ids[[...list.children].indexOf(one!)], b = one?.matches("button") ? one : one?.querySelector("[aria-pressed]");
        if (!id || !b) return;
        const on = !picked.has(id);
        if (on) picked.add(id); else picked.delete(id);
        b.ariaPressed = String(on);
        go.disabled = !picked.size;
        go.querySelector(".pick-word")!.textContent = picked.size ? `${word} ${picked.size}` : word;
        tell("");
      };
      void show();
    },
  });
};
