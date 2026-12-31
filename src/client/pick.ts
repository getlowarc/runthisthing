// A popup with a search box where you pick some of what it finds
import { api } from "./account/account.ts";
import { card, pickDot } from "./cards.ts";
import { avatar, esc, handle, icon, typeIcon } from "./page.ts";
import { ask } from "./popup.ts";
import { tell } from "./tell.ts";

/** find gives back the html for each one, by id. draw gets whether it's picked. save gives back what went wrong. With one you only pick one, and now is the one it starts on */
export const pickSome = <T>({ title, search, word, icon: symbol, kind, none, one: single, now, find, draw, save }: {
  title: string; search: string; word: string; icon?: string; kind: string; none: string; one?: boolean; now?: string;
  find: (q: string) => Map<string, T> | Promise<Map<string, T>>; draw: (one: T, picked: boolean) => string; save: (ids: string[]) => Promise<string | void>;
}) => {
  const picked = new Set(now ? [now] : []);
  return ask(`<div class="pick-top"><h2>${title}</h2><button type="button" class="btn btn-icon" aria-label="Close" onclick="this.closest('dialog').close()">${icon("x")}</button></div>
    <div class="pick-bar"><div class="search">${icon("search")}<input type="search" placeholder="${search}" aria-label="${search}" autocomplete="off"></div>
      <button class="btn btn-main can-load" value="yes" ${now ? "" : "disabled"}><span>${icon(symbol ?? (now ? "pencil" : kind === "cards" ? "plus" : "user-plus"))}<span class="pick-word">${word}</span></span></button></div>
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
        if (single) { picked.clear(); for (const old of list.querySelectorAll("[aria-pressed=true]")) old.ariaPressed = "false"; }
        if (on) picked.add(id); else picked.delete(id);
        b.ariaPressed = String(on);
        go.disabled = !picked.size;
        go.querySelector(".pick-word")!.textContent = picked.size && !single ? `${word} ${picked.size}` : word;
        tell("");
      };
      void show();
    },
  });
};

type Program = { id?: string; name: string; img?: string; type?: string | null };
/** Picks from programs you already have a list of. save gets their ids */
export const pickPrograms = ({ programs, ...more }: { title: string; word: string; programs: Program[]; one?: boolean; now?: string; save: (ids: string[]) => Promise<string | void> }) => pickSome({
  search: "Find a program", kind: "cards", none: "No programs.", ...more,
  find: q => new Map(programs.filter(p => p.name.toLowerCase().includes(q.toLowerCase())).map(p => [p.id!, p])),
  draw: (p, picked) => card({ name: p.name, url: "", icon: typeIcon(p.type), img: p.img, picked }),
});

/** What's picked, then the buttons to change it. onPick gets nothing once it's taken off. name is what it says instead of the program's, and size goes under it */
export const pickRow = <P extends Program>(row: HTMLElement, { word, programs, now, name, size, onPick }: { word: string; programs: P[]; now?: P; name?: string; size?: string; onPick: (p?: P) => void }) => {
  row.innerHTML = `<span class="cut"></span><button type="button" class="btn btn-second" aria-haspopup="dialog"></button><button type="button" class="btn btn-second" aria-label="Remove ${word}"><span>${icon("x")}Remove</span></button>`;
  const [text, pick, remove] = row.children as unknown as [HTMLElement, HTMLElement, HTMLElement];
  const show = () => {
    text.textContent = now ? name ?? now.name : `No ${word.toLowerCase()} selected`;
    text.classList.toggle("quiet", !now);
    if (size) text.insertAdjacentHTML("beforeend", `<small class="quiet">Best at ${size}</small>`);
    pick.innerHTML = `<span>${now ? icon("pencil") + "Change" : icon("plus") + "Add " + word}</span>`;
    pick.ariaLabel = `${now ? "Change" : "Add"} ${word}`;
    remove.hidden = !now;
  };
  const set = (p?: P) => { now = p; show(); onPick(p); };
  pick.onclick = () => pickPrograms({ title: now ? `Change ${word}` : `Add a ${word}`, word: now ? "Change" : "Add", programs, one: true, now: now?.id, save: async ([id]) => set(programs.find(p => p.id === id)) });
  remove.onclick = () => { set(); pick.focus(); };
  show();
};

/** Which program a thumbnail is from */
export const programOf = (img?: string | null) => img?.split("/")[3] ?? "";
/** A picture and a banner, for a form in ask: html goes in it, and fill starts it. They come from programs' thumbnails, so nobody can upload anything */
export const pickImages = (all: Program[], who: { img?: string; banner?: string }) => {
  const programs = [...new Map(all.filter(p => p.img).map(p => [p.id, p])).values()], now = { img: who.img ?? "", banner: who.banner ?? "" };
  return {
    html: `<div class="looks"></div>` + ["img", "banner"].map(name => `<input type="hidden" name="${name}"><div class="picked"></div>`).join(""),
    fill: (box: HTMLElement) => {
      const rows = box.querySelectorAll<HTMLElement>(".picked");
      const show = () => {
        box.querySelector(".looks")!.innerHTML = avatar("", now.img) + (now.banner ? `<img class="profile-banner" src="${esc(now.banner)}" alt="">` : `<span class="profile-banner" aria-hidden="true">${icon("photo")}</span>`);
        for (const name of ["img", "banner"] as const) box.querySelector<HTMLInputElement>(`[name=${name}]`)!.value = now[name];
      };
      (["img", "banner"] as const).forEach((name, i) => {
        const word = ["Picture", "Banner"][i]!, size = ["400 x 400", "1200 x 200"][i]!, img = now[name];
        pickRow(rows[i]!, { word, name: word, size, programs, now: img ? { id: programOf(img), name: "", img } : undefined, onPick: p => { now[name] = p?.img ?? ""; show(); } });
      });
      show();
    },
  };
};

type Person = { name: string; nick: string; img?: string };
/** Picks people, usually to invite. It starts with people you know, friends first, and leaves out anyone taken. save gets their usernames */
export const pickPeople = ({ me, taken, title = "Invite People", word = "Invite", icon, save }: { me: string; title?: string; word?: string; icon?: string; taken: Person[]; save: (names: string[]) => Promise<string | void> }) => {
  const out = new Set(taken.map(p => p.name));
  let known: Promise<Person[]> | undefined;
  const friends = async () => {
    const { data } = await api("/people/" + encodeURIComponent(me));
    const near = new Set(data?.lists.friends);
    return ((data?.people ?? []) as Person[]).sort((a, b) => +near.has(b.name) - +near.has(a.name));
  };
  return pickSome<Person>({
    title, search: "Username or nickname", word, icon, kind: "people", none: "Nobody found.", save,
    find: async q => {
      const found: Person[] = q ? (await api("/people?invite&q=" + encodeURIComponent(q))).data ?? [] : await (known ??= friends());
      return new Map(found.filter(p => !out.has(p.name)).slice(0, 30).map(p => [p.name, p]));
    },
    draw: (p, picked) => `<button type="button" class="pick-person" aria-pressed="${picked}">${pickDot}${avatar(p.nick || p.name, p.img)}<span class="cut">${esc(p.nick || p.name)}</span>${handle(p.name, p.nick)}</button>`,
  });
};
